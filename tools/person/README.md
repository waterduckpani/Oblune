# The person behind the glass

`site/assets/person/` is generated. Nothing in it is drawn by hand or made by an image model.

- **Source:** Human Base Meshes, asset bundle v1.4.1, by the Blender community and Blender Studio. Its README says: "All provided assets are public domain under the CC0 license." Only `GEO-body_male_realistic` and its eyes are used. (The Rain rig, which has its own CC-BY licence, is not.)
- **Download:** https://download.blender.org/demo/asset-bundles/human-base-meshes/human-base-meshes-bundle-v1.4.1.zip
- **Made here:** the jumper (the body's own surface, eased out and dropped on him with a cloth simulation), its ribs, the trousers, the hair, the brows, the skeleton, the skin weights, the palm lines and joint creases.

## Rebuild (Blender 5.3, about a minute)

    Blender -b --python build_person.py -- <human_base_meshes_bundle.blend> ../../site/assets/person <cache folder>

The cache folder keeps the slow steps (`body.npz`, `heat.npy`, `drape.npy`). Delete one to redo it.

## Check

    Blender -b --python check.py -- ../../site/assets/person <pictures folder> palms_flat:full:handR board_wrap:handR rest:head

`check.py` reads only the published files, poses them with plain numpy and takes pictures. It is also the reference for skinning, for the finger angles (`HANDP`) and for sharing a turn of the wrist along the forearm (`reach`).
