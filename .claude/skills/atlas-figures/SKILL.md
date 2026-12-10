---
name: atlas-figures
description: "Use when the user asks for an illustrated figure, or has granted atlas-figures and one would help explain something."
---

# Atlas Figures

When the request or conversation already selects a treatment, read its method and proceed directly.

A grant is the line `atlas-figures: allowed` in the chat, project instructions or lesson notes, optionally followed by a preferred treatment. Under a grant, add a figure where one helps explain the subject, depicting the subject itself: the object, mechanism or data drawn as objects. Use the preferred treatment or choose the best fit, name it in one line, and build without the menu. When the user grants figures in conversation, offer to record the grant line in the project instructions or lesson notes so it persists.

When the user asks for a figure with no treatment selected, present the full menu below with a short description of each option. Recommend suitable treatments from the user's subject, medium and intended use, explaining the fit, then wait for their choice before loading a method or building a figure. Here selection belongs to the user.

Show each option's sample from `assets/samples/` beside its description, as an inline image by absolute path when the host displays images. Where images do not display, point to `assets/gallery.html`. When the user asks to see, compare or demo the treatments, open that gallery.

| Treatment | Character | Read after selection |
| --- | --- | --- |
| Hairline | Restrained isometric line art; one geometric idea responds to the pointer. | [Create](references/hairline-create/hairline-create.md); for a supplied SVG, start with [Adopt](references/hairline-adopt/hairline-adopt.md) |
| Anatomy | Detailed physical mechanisms that explain technical ideas through moving parts and a shared model. | [Anatomy](references/anatomy/anatomy.md) |
| Engraved Figures | Monochrome scientific plates, wireframes, stippled charts and research posters. | [Engraved Figures](references/engraved-figures/engraved-figures.md) |
| Teardown | Evidence-led technical illustrations, coherent views and exploded assemblies of objects or conceptual layers. | [Teardown](references/teardown/teardown.md) |
| ISO-GLOW | Glowing isometric line art, interactive 3D objects, or solid-lit Lumen illustrations. | [ISO-GLOW](references/iso-glow/iso-glow.md) |
| Colorfigures | Colourful, hand-inked objects with working mechanisms, rotation and see-through views. | [Colorfigures](references/colorfigures/colorfigures.md) |
| Minicharts | Hand-drawn charts where subject objects carry the data, with values drawn to scale and touchable parts. | [Minicharts](references/minicharts/minicharts.md) |
| Plotter | Flat monochrome blueprint drawings where one construction relationship explains a product idea, as editable SVG with optional motion. | [Plotter](references/plotter/plotter.md) |

Follow the selected method and its conditional references. Its folder is the method's base directory for assets, scripts and examples; resolve `<skill folder>` there. Keep its visual grammar and engine together. Selecting several treatments means separate variants, unless the user requests a blend. A recommendation alone does not select a treatment.
