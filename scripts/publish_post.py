#!/usr/bin/env python3
"""Публикация статьи: проверка, сборка, коммит, пуш, ожидание Vercel и проверка URL."""
import os
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
GH_REPO = "kirpokik/myblog"


def run(cmd, cwd=REPO, check=True, capture=True):
    p = subprocess.run(
        cmd, cwd=str(cwd), text=True,
        stdout=subprocess.PIPE if capture else None,
        stderr=subprocess.PIPE if capture else None,
    )
    if check and p.returncode != 0:
        msg = (p.stderr or p.stdout or "").strip()
        raise RuntimeError(f"Команда {' '.join(cmd)} завершилась с ошибкой: {msg}")
    return p


def die(msg):
    print(f"Ошибка: {msg}", file=sys.stderr)
    sys.exit(1)


def resolve_file(arg):
    if not arg:
        die("использование: ./scripts/publish-post.sh content/posts/<slug>.md | <slug>")
    if arg.startswith("content/posts/") and arg.endswith(".md"):
        f = arg
    elif arg.startswith("content/posts/"):
        f = arg + ".md"
    elif arg.endswith(".md"):
        f = "content/posts/" + arg
    else:
        f = "content/posts/" + arg + ".md"
    path = (REPO / f).resolve()
    try:
        rel = path.relative_to(REPO).as_posix()
    except ValueError:
        die("статья должна лежать внутри репозитория")
    if not path.is_file():
        die(f"файл не найден: {f}")
    if not rel.startswith("content/posts/"):
        die(f"статья должна лежать в content/posts/: {rel}")
    return path, rel


def parse_front_matter(rel, path):
    text = path.read_text(encoding="utf-8")
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n", text, re.S)
    if not m:
        die(f"{rel}: нет front matter в формате --- ... ---")
    fm = m.group(1)

    def field(name):
        mm = re.search(r"^" + re.escape(name) + r":\s*(.*)$", fm, re.M)
        return mm.group(1).strip() if mm else ""

    for k in ("title", "date", "description"):
        if not field(k):
            die(f"{rel}: не заполнено поле {k}")
    if field("draft").lower() != "false":
        die(f"{rel}: draft должен быть false")
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", field("date")):
        die(f"{rel}: date должен быть в формате YYYY-MM-DD")
    if not re.match(r"^[a-z0-9]+(?:-[a-z0-9]+)*\.md$", os.path.basename(rel)):
        die(f"{rel}: имя файла должно быть kebab-case: <slug>.md")
    if re.search(r"\b(TODO|TBD|FIXME|Lorem ipsum)\b", text, re.I):
        die(f"{rel}: в тексте остались заглушки (TODO/TBD/FIXME/Lorem ipsum)")
    if re.search(r"Место для|Здесь ты вставляешь|\[brief summary|yourprofile", text):
        die(f"{rel}: в тексте остался шаблон")
    refs = []
    for ref in re.findall(r"""["'(\s]((?:/images/|/assets/|/files/)[^)"'\s>]+)""", text):
        ref = ref.split("?")[0].split("#")[0]
        static_rel = "static/" + ref.lstrip("/")
        if not (REPO / static_rel).exists():
            die(f"{rel}: ссылка на отсутствующий файл: {ref}")
        if static_rel not in refs:
            refs.append(static_rel)
    title = field("title")
    if len(title) >= 2 and title[0] == title[-1] and title[0] in "\"'":
        title = title[1:-1]
    return title, refs


def build_and_get_url(rel):
    with tempfile.TemporaryDirectory() as tmp:
        p = run(["hugo", "--panicOnWarning", "--destination", tmp], check=False)
        if p.returncode != 0:
            sys.stderr.write((p.stderr or "") + (p.stdout or ""))
            die("сборка Hugo не прошла")
    p = run(["hugo", "list", "all"])
    for row in csv_rows(p.stdout):
        if row and row[0] == rel:
            url = row[7] if len(row) > 7 else ""
            if url:
                return url
    die(f"{rel}: не удалось определить URL через hugo list all")


def csv_rows(text):
    import csv
    import io
    return list(csv.reader(io.StringIO(text)))


def gh_json(args, check=True):
    p = run(["gh", "api", *args], check=check)
    return p.stdout.strip() if p else ""


def wait_deploy(sha):
    print("Жду production-деплой Vercel (до 3 минут)...")
    for _ in range(36):
        dep_id = gh_json([f"repos/{GH_REPO}/deployments?sha={sha}&per_page=1", "--jq", ".[0].id // empty"], check=False)
        if dep_id:
            state = gh_json([f"repos/{GH_REPO}/deployments/{dep_id}/statuses?per_page=1", "--jq", ".[0].state // empty"], check=False)
            if state == "success":
                print("Деплой Vercel: success")
                return
            if state in ("failure", "error"):
                die(f"деплой Vercel завершился ошибкой: {state}")
        time.sleep(5)
    die(f"деплой Vercel не завершился за 3 минуты (sha {sha[:8]})")


def wait_http(url):
    code = ""
    for _ in range(12):
        p = run(["curl", "-s", "-o", "/dev/null", "-w", "%{http_code}", "--max-time", "15", url], check=False)
        code = (p.stdout or "").strip() if p else ""
        if code == "200":
            return
        time.sleep(5)
    die(f"страница {url} вернула HTTP {code}")


def main():
    arg = sys.argv[1] if len(sys.argv) > 1 else ""
    path, rel = resolve_file(arg)
    title, image_refs = parse_front_matter(rel, path)
    extra = [x for x in os.environ.get("PUBLISH_EXTRA_FILES", "").split() if x]
    files = [rel] + image_refs + extra
    print(f"Статья: {title}")

    print("Проверяю сборку Hugo...")
    url = build_and_get_url(rel)
    print(f"URL: {url}")

    branch = run(["git", "rev-parse", "--abbrev-ref", "HEAD"]).stdout.strip()
    if branch != "main":
        die(f"текущая ветка {branch}, публикация только из main")

    if not run(["git", "status", "--porcelain", "--", *files]).stdout.strip():
        die(f"нет изменений относительно git для {rel} и его картинок — коммитить нечего")

    other = run(["git", "status", "--porcelain"]).stdout.strip().splitlines()
    other = [line for line in other if not any(line.endswith(" " + f) for f in files)]
    if other:
        print("Примечание: есть другие незакоммиченные файлы (не трогаю):")
        for line in other[:5]:
            print("  " + line)

    run(["git", "add", "--", rel])
    if image_refs:
        # static/images частично покрыт .gitignore — добавляем картинки принудительно
        run(["git", "add", "-f", "--", *image_refs])
    if extra:
        # сопутствующие правки (CSS, удаление старой статьи и т.п.)
        run(["git", "add", "-A", "--", *extra])
    run(["git", "commit", "-q", "-m", f"post: {title}", "--", *files])
    run(["git", "push", "-q", "origin", "main"])
    sha = run(["git", "rev-parse", "HEAD"]).stdout.strip()
    print(f"Запушено: {sha[:8]}")

    wait_deploy(sha)
    print("Проверяю страницу...")
    wait_http(url)
    print(f"Готово: {url} (HTTP 200)")


if __name__ == "__main__":
    try:
        main()
    except RuntimeError as e:
        die(str(e))
