import { readFileSync } from "node:fs";

const tokensCss = readFileSync(new URL("./assets/tokens.css", import.meta.url), "utf8");
const ownedTokens = [
  ...new Set([...tokensCss.matchAll(/(--[a-z0-9-]+)\s*:/gu)].map((match) => match[1])),
];

export default {
  rules: {
    "block-no-empty": true,
    "color-no-invalid-hex": true,
    "declaration-block-no-duplicate-custom-properties": true,
    "declaration-block-no-duplicate-properties": true,
    "no-invalid-double-slash-comments": true,
    "property-no-unknown": true,
    "property-disallowed-list": ownedTokens,
  },
  overrides: [
    {
      files: ["**/assets/tokens.css", "assets/tokens.css"],
      rules: {
        "property-disallowed-list": null,
      },
    },
    {
      files: ["**/*.html"],
      customSyntax: "postcss-html",
    },
  ],
};
