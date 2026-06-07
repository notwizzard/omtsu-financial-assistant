import { createTheme, rem } from "@mantine/core";

export const theme = createTheme({
  primaryColor: "teal",
  defaultRadius: "lg",
  fontFamily:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  headings: {
    fontWeight: "700",
    sizes: {
      h1: { fontSize: rem(26) },
      h2: { fontSize: rem(21) },
      h3: { fontSize: rem(17) },
    },
  },
  components: {
    Card: { defaultProps: { shadow: "sm", padding: "lg", radius: "lg" } },
    Button: { defaultProps: { radius: "xl" } },
  },
});
