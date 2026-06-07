import { Badge, Box, Group, Stack, Text, UnstyledButton } from "@mantine/core";
import { IconChartPie, IconMessageCircle, IconPlus } from "@tabler/icons-react";
import { useLocation, useNavigate } from "react-router-dom";

const items = [
  { path: "/upload", label: "Добавить", icon: IconPlus, disabled: false },
  { path: "/analytics", label: "Аналитика", icon: IconChartPie, disabled: false },
  { path: "/chat", label: "Ассистент", icon: IconMessageCircle, disabled: false },
];

export function BottomNav() {
  const nav = useNavigate();
  const { pathname } = useLocation();

  return (
    <Box
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        background: "var(--mantine-color-body)",
        borderTop: "1px solid var(--mantine-color-gray-2)",
        paddingBottom: "var(--safe-bottom)",
        zIndex: 100,
      }}
    >
      <Group justify="space-around" gap={0} py={8}>
        {items.map((it) => {
          const active = pathname.startsWith(it.path);
          const Icon = it.icon;
          return (
            <UnstyledButton
              key={it.path}
              onClick={() => !it.disabled && nav(it.path)}
              style={{ flex: 1, opacity: it.disabled ? 0.45 : 1 }}
            >
              <Stack align="center" gap={2}>
                <Box pos="relative">
                  <Icon
                    size={24}
                    color={
                      active
                        ? "var(--mantine-color-teal-6)"
                        : "var(--mantine-color-gray-6)"
                    }
                  />
                  {it.disabled && (
                    <Badge
                      size="xs"
                      color="gray"
                      variant="light"
                      pos="absolute"
                      top={-10}
                      left={18}
                      style={{ transform: "scale(0.7)" }}
                    >
                      скоро
                    </Badge>
                  )}
                </Box>
                <Text
                  size="xs"
                  c={active ? "teal.7" : "gray.6"}
                  fw={active ? 600 : 400}
                >
                  {it.label}
                </Text>
              </Stack>
            </UnstyledButton>
          );
        })}
      </Group>
    </Box>
  );
}
