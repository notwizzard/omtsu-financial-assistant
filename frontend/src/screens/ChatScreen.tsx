import {
  ActionIcon,
  Badge,
  Box,
  Group,
  Loader,
  Paper,
  Stack,
  Text,
  Textarea,
  ThemeIcon,
  Title,
} from "@mantine/core";
import { useMutation } from "@tanstack/react-query";
import { IconSend, IconSparkles } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { TypographyStylesProvider } from "@mantine/core";

import { api } from "../api/client";
import type { ChatMessage } from "../api/types";
import { Screen } from "../components/Screen";

const GREETING: ChatMessage = {
  role: "assistant",
  content:
    "Привет! Я ваш финансовый ассистент. Знаю ваши траты за последние месяцы — " +
    "спросите что угодно: куда уходят деньги, где можно сэкономить или как быстрее " +
    "дойти до цели.",
};

const SUGGESTIONS = [
  "Куда уходит больше всего денег?",
  "Где я переплачиваю?",
  "Как сэкономить в этом месяце?",
  "На сколько вырастут накопления, если урезать необязательное?",
];

export function ChatScreen() {
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const mutation = useMutation({
    mutationFn: (text: string) =>
      api.sendChat(
        text,
        messages.filter((m) => m !== GREETING)
      ),
    onSuccess: (reply) => setMessages((m) => [...m, reply]),
    onError: () =>
      setMessages((m) => [
        ...m,
        { role: "assistant", content: "Не получилось ответить 😕 Попробуйте ещё раз." },
      ]),
  });

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, mutation.isPending]);

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || mutation.isPending) return;
    setMessages((m) => [...m, { role: "user", content: trimmed }]);
    setInput("");
    mutation.mutate(trimmed);
  }

  const showSuggestions = messages.length === 1 && !mutation.isPending;

  return (
    <Screen>
      <Box pb={96}>
        <Group justify="space-between" mb="md" pt="xs">
          <Group gap="sm">
            <ThemeIcon size={40} radius="xl" color="teal" variant="light">
              <IconSparkles size={22} />
            </ThemeIcon>
            <Box>
              <Title order={2}>Ассистент</Title>
              <Text size="xs" c="dimmed">
                Финансовый эксперт на основе ваших трат
              </Text>
            </Box>
          </Group>
          <Badge color="teal" variant="light">
            online
          </Badge>
        </Group>

        <Stack gap="sm">
          {messages.map((m, i) => (
            <Bubble key={i} message={m} />
          ))}
          {mutation.isPending && (
            <Group justify="flex-start">
              <Paper radius="lg" px="md" py="sm" bg="gray.1">
                <Group gap={8}>
                  <Loader size="xs" color="teal" type="dots" />
                  <Text size="sm" c="dimmed">
                    печатает…
                  </Text>
                </Group>
              </Paper>
            </Group>
          )}
          <div ref={endRef} />
        </Stack>

        {showSuggestions && (
          <Stack gap={6} mt="md">
            {SUGGESTIONS.map((s) => (
              <Paper
                key={s}
                withBorder
                radius="lg"
                px="md"
                py="xs"
                onClick={() => send(s)}
                style={{ cursor: "pointer" }}
              >
                <Text size="sm" c="teal.7">
                  {s}
                </Text>
              </Paper>
            ))}
          </Stack>
        )}
      </Box>

      <Box
        style={{
          position: "fixed",
          left: 0,
          right: 0,
          bottom: "calc(64px + var(--safe-bottom))",
          background: "var(--mantine-color-body)",
          borderTop: "1px solid var(--mantine-color-gray-2)",
          padding: 8,
          zIndex: 90,
        }}
      >
        <Group gap="xs" wrap="nowrap" maw={460} mx="auto" align="flex-end">
          <Textarea
            flex={1}
            radius="xl"
            autosize
            minRows={1}
            maxRows={4}
            placeholder="Спросите ассистента…"
            value={input}
            onChange={(e) => setInput(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
          />
          <ActionIcon
            size={42}
            radius="xl"
            color="teal"
            variant="filled"
            disabled={!input.trim() || mutation.isPending}
            onClick={() => send(input)}
          >
            <IconSend size={20} />
          </ActionIcon>
        </Group>
      </Box>
    </Screen>
  );
}

function Bubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";
  return (
    <Group justify={isUser ? "flex-end" : "flex-start"}>
      <Paper
        radius="lg"
        px="md"
        py="sm"
        maw="82%"
        bg={isUser ? "teal.6" : "gray.1"}
        c={isUser ? "white" : undefined}
        style={{
          borderBottomRightRadius: isUser ? 4 : undefined,
          borderBottomLeftRadius: isUser ? undefined : 4,
        }}
      >
        {isUser ? (
          <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
            {message.content}
          </Text>
        ) : (
          <TypographyStylesProvider className="chat-md">
            <ReactMarkdown>{message.content}</ReactMarkdown>
          </TypographyStylesProvider>
        )}
      </Paper>
    </Group>
  );
}
