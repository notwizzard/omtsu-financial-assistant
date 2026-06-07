import { Badge, Button, Card, Group, List, Stack, Text, ThemeIcon } from "@mantine/core";
import {
  IconBrandChrome,
  IconCheck,
  IconDeviceMobileDown,
  IconDotsVertical,
  IconShare2,
  IconSquarePlus,
} from "@tabler/icons-react";

import { usePwaInstall } from "../hooks/usePwaInstall";

export function PwaInstallCard() {
  const { platform, installed, canPrompt, promptInstall } = usePwaInstall();

  if (installed) {
    return (
      <Card withBorder padding="sm" radius="md" bg="teal.0">
        <Group gap="sm" wrap="nowrap">
          <ThemeIcon color="teal" radius="xl" variant="light">
            <IconCheck size={18} />
          </ThemeIcon>
          <Text size="sm" fw={500}>
            Приложение установлено — вы открыли его с домашнего экрана 🎉
          </Text>
        </Group>
      </Card>
    );
  }

  return (
    <Card withBorder padding="md" radius="md">
      <Group gap="sm" mb="xs" wrap="nowrap">
        <ThemeIcon color="teal" radius="md" variant="light" size={38}>
          <IconDeviceMobileDown size={22} />
        </ThemeIcon>
        <div>
          <Text fw={600}>Установите на телефон</Text>
          <Text size="xs" c="dimmed">
            Чтобы открывать как приложение, без браузера
          </Text>
        </div>
      </Group>

      {platform === "ios" && (
        <List spacing={6} size="sm" mt="xs" center>
          <List.Item
            icon={
              <ThemeIcon color="gray" variant="light" radius="xl" size={26}>
                <IconShare2 size={15} />
              </ThemeIcon>
            }
          >
            Нажмите <b>Поделиться</b> внизу Safari
          </List.Item>
          <List.Item
            icon={
              <ThemeIcon color="gray" variant="light" radius="xl" size={26}>
                <IconSquarePlus size={15} />
              </ThemeIcon>
            }
          >
            Выберите <b>«На экран „Домой"»</b>
          </List.Item>
          <List.Item
            icon={
              <ThemeIcon color="teal" variant="light" radius="xl" size={26}>
                <IconCheck size={15} />
              </ThemeIcon>
            }
          >
            Нажмите <b>«Добавить»</b> — готово
          </List.Item>
        </List>
      )}

      {platform === "android" && (
        <Stack gap="xs" mt="xs">
          {canPrompt ? (
            <Button
              color="teal"
              leftSection={<IconDeviceMobileDown size={18} />}
              onClick={promptInstall}
            >
              Установить приложение
            </Button>
          ) : (
            <List spacing={6} size="sm" center>
              <List.Item
                icon={
                  <ThemeIcon color="gray" variant="light" radius="xl" size={26}>
                    <IconDotsVertical size={15} />
                  </ThemeIcon>
                }
              >
                Откройте меню <b>⋮</b> в Chrome
              </List.Item>
              <List.Item
                icon={
                  <ThemeIcon color="teal" variant="light" radius="xl" size={26}>
                    <IconSquarePlus size={15} />
                  </ThemeIcon>
                }
              >
                Выберите <b>«Установить приложение»</b>
              </List.Item>
            </List>
          )}
        </Stack>
      )}

      {platform === "desktop" && (
        <Stack gap="xs" mt="xs">
          {canPrompt ? (
            <Button
              color="teal"
              leftSection={<IconDeviceMobileDown size={18} />}
              onClick={promptInstall}
            >
              Установить приложение
            </Button>
          ) : (
            <Group gap="xs" wrap="nowrap">
              <ThemeIcon color="gray" variant="light" radius="md">
                <IconBrandChrome size={18} />
              </ThemeIcon>
              <Text size="sm">
                Нажмите иконку <b>установки</b> в адресной строке или меню браузера →{" "}
                <b>«Установить ФинАссистент»</b>
              </Text>
            </Group>
          )}
          <Badge variant="light" color="gray" size="sm">
            На телефоне приложение ставится в один тап
          </Badge>
        </Stack>
      )}
    </Card>
  );
}
