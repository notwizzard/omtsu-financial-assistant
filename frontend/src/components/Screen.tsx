import { Box, Container } from "@mantine/core";
import type { ReactNode } from "react";

/** Mobile-first page wrapper: capped width, padding, room for the bottom nav. */
export function Screen({ children }: { children: ReactNode }) {
  return (
    <Box
      style={{
        minHeight: "100%",
        paddingTop: "calc(var(--safe-top) + 8px)",
        paddingBottom: "92px",
      }}
    >
      <Container size={460} px="md">
        {children}
      </Container>
    </Box>
  );
}
