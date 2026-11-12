Shared assets for the Stitch reference screens.

stitch.src.css        Tailwind input plus fonts and small component rules.
tailwind.config.cjs   Theme. Colors point at the --gn-* tokens in ghost-narrator-ui/tokens.css.
stitch.css            Compiled output. Do not edit by hand.
stitch.js             Theme switch, screen-to-screen buttons, dismiss and filter chips.

Rebuild after changing a code.html class or the config:

  cd stitch_ghostnarrator/assets
  npx --yes tailwindcss@3.4.17 -c tailwind.config.cjs -i stitch.src.css -o stitch.css --minify

Fonts load from node_modules/@fontsource (run npm ci first). Icons are inline SVG.
No network request is made when a screen opens.
