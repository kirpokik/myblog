# Blog Post Creation Workflow

## When user asks to write a blog post:

### Step 1: Understand the topic
- User will describe the post in Russian
- Ask clarifying questions if needed (target audience, tone, technical depth)

### Step 2: Create the post
- Translate and write the post in English
- Follow the Hugo markdown structure
- Add proper front matter (title, date, description, tags)
- Include code blocks with syntax highlighting if technical
- Add images if mentioned (reference from /images/)
- Keep tone casual and personal (first person)

### Step 3: Save the post
- File location: /home/fred/myblog/content/posts/
- Filename: kebab-case-slug.md (e.g., my-cool-post.md)
- Use `hugo new content posts/slug.md` or write directly

### Step 4: Preview
- Start Hugo server: `hugo server -D` (in background)
- URL: http://localhost:1313/posts/<slug>/
- Check formatting, images, code blocks

### Step 5: Deploy (on user approval)
```bash
cd /home/fred/myblog
git add .
git commit -m "post: <title>"
git push
```

## Post Style Guide
- Language: English
- Tone: casual, first person, like talking to a friend
- Structure: intro → problem/context → solution/guide → key takeaways
- Length: 300-800 words typical
- Include "coming next" teaser at the end when part of a series
- Use emoji sparingly (👉 for links, ⚠️ for warnings)

## Slug Rules
- lowercase, hyphens only
- descriptive but concise
- e.g., "how-to-setup-hugo-on-fedora", "best-linux-terminals"
