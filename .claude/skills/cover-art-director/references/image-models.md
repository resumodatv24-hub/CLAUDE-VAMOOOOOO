# Image model reference

How to write a cover prompt for each image model. Checked 7 Dec 2026. Image models change every few months: if the user's model or version is not here, say so and write a clear natural-language prompt, which every model understands.

Keep the concept the same across models; change only the format.

Sources: [Best text-to-image models in 2026](https://futureagi.com/blog/text-to-photo-llm-2025/) · [Ideogram](https://en.wikipedia.org/wiki/Ideogram_(text-to-image_model)) · [Flux](https://en.wikipedia.org/wiki/Flux_(text-to-image_model)) · [Recraft](https://en.wikipedia.org/wiki/Recraft) · [Image generators tested, 2026](https://www.aitoolssme.com/comparison/image-generators)

## Midjourney (V8, V8.1 default since June 2026)

- Tight visual phrasing in one paragraph: subject, setting, light, palette, composition, finish. Avoid long lists of disconnected keywords.
- End with parameters: `--ar 1:1` for a cover; `--no text, letters, watermark` for exclusions; a lower `--stylize` (or `--style raw` where the version supports it) when the look should stay restrained.
- Add a version parameter only if the user names a version; otherwise leave it out so their account default applies.
- Weak at exact typography: leave space for the title and add it in a design tool.

## GPT Image (OpenAI, GPT Image 2.5)

- Full natural-language sentences with explicit composition ("the moon sits in the upper left third, the rest is empty ink-blue").
- No negative field: describe the wanted result instead ("a clean, empty background" rather than "no clutter").
- Follows instructions closely and renders short text well; if the user wants the title on the cover, put the exact words in quotes and say where they go.
- Ask for a square image.

## Nano Banana Pro (Google, Gemini)

- Natural language, as you would brief a designer. Strong at following detailed composition and at keeping a subject consistent across images, which helps a series of covers.
- No negative field: phrase exclusions positively.
- Can edit an existing image in plain language: useful for variations on a chosen concept instead of starting again.
- Renders short text well when quoted exactly.

## FLUX (Black Forest Labs, FLUX 3 and earlier)

- Natural-language prompts work best; front-load the subject and the most important visual traits.
- Most hosts have no negative prompt for FLUX: describe what you want instead.
- Set the aspect ratio in the host's settings (1:1).

## Ideogram (4.5 / 4.6)

- The strongest choice when the cover needs readable typography. Put the exact title in quotes and describe font style and position.
- Natural language; set the aspect ratio to 1:1 in the settings.
- Exclusions go in the negative prompt field where the interface offers one.

## Stable Diffusion (SD 3.5, SDXL and fine-tunes)

- A main prompt plus a separate negative prompt field. Keep the main prompt readable; use weighting `(term:1.2)` only for the one element that keeps getting lost.
- Negative prompt: only what is likely to go wrong for this image (text, watermark, extra fingers if hands are visible, clutter), not a giant generic list.
- Set the size to a square resolution the checkpoint was trained for (1024 × 1024 for SDXL and SD 3.5).

## Recraft (V4.1)

- Good for graphic, vector and illustration covers; choose the style preset in the interface and keep the prompt about subject, composition and palette.
- Natural language; set 1:1.

## Unknown or unnamed model

Write one clear natural-language prompt with the subject, setting, light, palette, composition and finish, plus a separate short list of exclusions the user can paste into a negative field if their model has one. Ask in one line which model they use.

## Distribution specs to mention when relevant

Stores generally want a square image of at least 3000 × 3000 px in RGB. Generate as large as the model allows and upscale if needed; check the user's distributor for its exact rules.
