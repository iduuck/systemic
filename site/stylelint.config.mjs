// Dogfood: the site's CSS, including <style> blocks in .astro files, against our own Stylelint preset.
export default {
  extends: ["../configs/stylelint.mjs"],
  overrides: [
    { files: ["**/*.astro"], customSyntax: "postcss-html" },
    {
      // Explanatory animations (fake cursors, taps, highlights) run slow on purpose so they can be followed.
      files: ["src/components/demos/**"],
      rules: { "systomic/animation-duration": null },
    },
  ],
};
