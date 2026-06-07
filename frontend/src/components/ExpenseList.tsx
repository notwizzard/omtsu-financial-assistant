import { Badge, Box, Button, Card, Center, Group, Loader, Stack, Text } from "@mantine/core";
import { IconPencil } from "@tabler/icons-react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { api } from "../api/client";
import type { Expense } from "../api/types";
import { category, NECESSITY } from "../lib/categories";
import { money, shortDate } from "../lib/format";
import { ExpenseEditModal } from "./ExpenseEditModal";

const PAGE = 20;

export function ExpenseList({
  start,
  end,
  cats,
}: {
  start: string;
  end: string;
  cats: string[];
}) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Expense | null>(null);

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useInfiniteQuery({
      queryKey: ["expenses", start, end, cats],
      queryFn: ({ pageParam }) =>
        api.listExpenses({ start, end, categories: cats, limit: PAGE, offset: pageParam }),
      initialPageParam: 0,
      getNextPageParam: (last, pages) => (last.has_more ? pages.length * PAGE : undefined),
    });

  const items = data?.pages.flatMap((p) => p.items) ?? [];
  const total = data?.pages[0]?.total ?? 0;

  function afterSave() {
    qc.invalidateQueries({ queryKey: ["expenses"] });
    qc.invalidateQueries({ queryKey: ["summary"] });
    qc.invalidateQueries({ queryKey: ["range"] });
  }

  if (isLoading) {
    return (
      <Center h={80}>
        <Loader color="teal" size="sm" />
      </Center>
    );
  }
  if (total === 0) return null;

  return (
    <Card withBorder>
      <Group justify="space-between" mb="sm">
        <Text fw={600}>Операции</Text>
        <Text size="xs" c="dimmed">
          {items.length} из {total}
        </Text>
      </Group>

      <Stack gap={6}>
        {items.map((e) => (
          <ExpenseRow key={e.id} expense={e} onEdit={() => setEditing(e)} />
        ))}
      </Stack>

      {hasNextPage && (
        <Button
          variant="light"
          color="teal"
          fullWidth
          mt="sm"
          loading={isFetchingNextPage}
          onClick={() => fetchNextPage()}
        >
          Показать ещё
        </Button>
      )}

      <ExpenseEditModal
        expense={editing}
        onClose={() => setEditing(null)}
        onSaved={afterSave}
      />
    </Card>
  );
}

function ExpenseRow({ expense, onEdit }: { expense: Expense; onEdit: () => void }) {
  const cat = category(expense.category);
  const nec = NECESSITY[expense.necessity];
  return (
    <Card
      withBorder
      padding="xs"
      radius="md"
      onClick={onEdit}
      style={{ cursor: "pointer" }}
    >
      <Group justify="space-between" wrap="nowrap">
        <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
          <Box
            style={{
              fontSize: 20,
              width: 34,
              height: 34,
              borderRadius: 10,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: `var(--mantine-color-${cat.color}-1)`,
              flexShrink: 0,
            }}
          >
            {cat.emoji}
          </Box>
          <Box style={{ minWidth: 0 }}>
            <Text size="sm" fw={500} lineClamp={1}>
              {expense.name}
            </Text>
            <Group gap={6} wrap="nowrap">
              <Text size="xs" c="dimmed">
                {shortDate(expense.spent_on)}
              </Text>
              <Badge size="xs" variant="light" color={nec?.color ?? "gray"}>
                {nec?.label}
              </Badge>
            </Group>
          </Box>
        </Group>
        <Group gap={6} wrap="nowrap" style={{ flexShrink: 0 }}>
          <Text size="sm" fw={700}>
            {money(expense.amount)}
          </Text>
          <IconPencil size={15} color="var(--mantine-color-gray-5)" />
        </Group>
      </Group>
    </Card>
  );
}
