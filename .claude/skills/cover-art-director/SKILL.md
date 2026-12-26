---
name: cover-art-director
description: "Creates cover art concepts and production-ready text-to-image prompts for singles, EPs and albums from song context, lyrics and artist identity: three scored concepts, the best one as a final prompt, a negative prompt and model-specific versions. Use when the user wants cover art, album art, artwork for a release, or a better image prompt for a cover."
license: MIT
metadata:
  author: Vocaler
  version: "1.4.0"
  category: release-and-publishing
  homepage: https://skills.vocaler.ai/cover-art-director/
  repository: https://github.com/Vocaler-AI/music-skills
---

# Cover Art Director

Turns a song into cover art direction: what the song is really about, three different visual concepts, an honest comparison, and the winner written as a production-ready prompt for the user's image model. It writes prompts; it does not generate the image.

## When to use

- Cover art for a single, EP or album, from a title, lyrics, a summary or just a genre and mood.
- Improving a weak cover-art prompt, or moving one to another image model.
- Visual directions before anything is generated, or one visual identity across several releases.

## What to look for in the request

- Title, genre, mood, lyrics or a summary of what the song is about.
- The artist's identity: earlier covers, palette, recurring motifs, whether the artist appears on covers.
- The target image model and version (Midjourney, GPT Image, Nano Banana, FLUX, Ideogram, Stable Diffusion...).
- Things to include or avoid, a reference image, and whether title text should be on the cover.

Do not interview the user. With little input, infer a direction from title, genre and mood, keep the concepts simple rather than inventing a backstory, and state an assumption only when it changes the result.

## Workflow

1. **Read the song.** Name the core emotion, the tension inside it (desire vs distance, calm vs dread), the theme in one sentence and three mood words. The tension is usually more useful than the surface mood.
2. **Name the obvious image.** Write down the picture anyone would reach for first for this title and genre (lo-fi: a cosy desk at night or a moon; heartbreak: a cracked heart; trap: a chain or a car). That image is off the table for the winner unless you give it a twist that makes it unfamiliar.
3. **Find visual metaphors, not illustrations.** Turn the emotion into structure: scale, distance, absence, framing, light, colour temperature, texture. "My heart is on fire" is not a burning heart; it might be one warm light in a cold room. See `references/visual-language.md` for archetypes, metaphor patterns and the cliché list.
4. **Write three concepts that differ in strategy,** not three versions of one idea. A good default mix: one minimal or symbolic, one scene, one portrait, surreal, abstract or graphic. Each gets one focal point.
5. **Score and choose.** Score each 1-5 on emotional fit, originality, thumbnail strength, genre fit, artist fit and commercial usability. Pick the best balance, not just the most original; then check the pick against step 2. If the winner is the obvious image, choose again or change it.
6. **Write the final prompt** for the chosen concept in the target model's format (see `references/image-models.md`): subject, setting, mood, style, lighting, palette, composition, finish, square cover framing. The prompt must describe exactly the concept you chose, with the same subject, shapes and colours.
7. **Add exclusions where the model reads them** (a negative field, `--no`, or positive wording for models without one), and adapt to other models only if asked.

## Rules

- **Music first.** The image comes from the song, not from a style picked at random. Do not illustrate lyrics literally.
- **One strong focal point** that still reads at thumbnail size (about 60 px on a phone). If a concept only works large, drop it.
- **Premium over busy:** a limited palette, deliberate negative space, clean separation between subject and background. Do not add detail just to look creative.
- **Genre fit without genre cliché.** Let the genre guide intensity, texture and palette, not the subject.
- **Artist identity is a constraint, not a template.** Keep recurring palette, motif or portrait treatment when given; a new cover should feel related, not identical.
- **No text in the artwork by default.** Title and artist name are a separate design layer; leave negative space for them. If the user wants text in the image, keep it short and pick a model that renders text well.
- **Never write "no text" or "without X" in a main prompt;** image models often add what is named. Exclusions go in the model's negative mechanism.
- **Do not assume the artist's gender, age or appearance** when they were not given; keep figures ambiguous or out of frame.
- **Distribution-safe:** square 1:1, no watermarks, fake logos, brand marks, app interfaces, recognisable characters or celebrity likenesses. Stores reject covers with these.
- **Use the model and version the user names.** If their version is not in the reference, say so and write a natural-language prompt that works anywhere.
- Keep explanations short: the concepts and the prompt are the deliverable.

## Output format

```markdown
**The song:** core emotion · tension · theme (one sentence) · mood: word, word, word
**Avoiding:** [the obvious image from step 2]

### 1. [Concept name] — [archetype]
[2-3 sentences: focal point, metaphor, palette, light, composition]
Emotional fit X · Originality X · Thumbnail X · Genre X · Artist X · Usability X

### 2. ...
### 3. ...

**Pick:** [name], because [1-2 sentences tied to the song]

**Prompt ([model + version]):**
[the production-ready prompt, with the model's parameters]

**Exclusions:** [negative prompt or --no list, only if the model uses one]
```

If the user asks for something short, give the three concept names with one line each, the pick and the prompt; still do the analysis and scoring behind it.

## Example

**Request:** Cover art for a melancholic synth-pop single called 'Static Hearts', about a long-distance relationship kept alive by late-night video calls. I use Midjourney.

**Response (abridged):**

```
The song: longing · closeness on a screen vs real distance · love that only exists through a signal · mood: blue, tender, restless
Avoiding: a neon heart, or a couple's silhouettes on a synthwave grid

1. Two Glows — minimal symbolic
Two phone screens face each other across a dark bed, lighting the sheet between them in cold blue; no people, just the gap.
Emotional fit 5 · Originality 4 · Thumbnail 4 · Genre 4 · Artist 4 · Usability 5
...
Pick: Two Glows: the distance is the subject, and two small lights read at any size.

Prompt (Midjourney):
two smartphones lying face-up on opposite sides of a dark unmade bed, their screens casting cold blue light across the empty sheet between them, late-night stillness, deep navy and pale cyan palette with one faint warm reflection, overhead view, wide negative space in the middle, cinematic still, soft film grain --ar 1:1 --no text, letters, watermark, people
```

## Bundled files

- `references/visual-language.md`: archetypes and when each fits, emotion-to-visual patterns, the cliché list, style vocabulary.
- `references/image-models.md`: how each current image model wants its prompt, parameters and exclusions (with the date it was checked).

## Works well with

- `artist-branding` when the artist has no visual identity yet.
- `music-video-concept` to carry the cover into a visualizer or video.

Suggest one of these only when the user's next step needs it.
