import {
  Button,
  Group,
  Modal,
  NumberInput,
  Select,
  Stack,
  TextInput,
} from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { notifications } from "@mantine/notifications";
import { useMutation } from "@tanstack/react-query";
import dayjs from "dayjs";
import { useEffect, useState } from "react";

import { api } from "../api/client";
import type { Expense, ExpenseUpdate } from "../api/types";
import { CATEGORIES, GOAL_IMPACT, NECESSITY, REGULARITY } from "../lib/categories";

import "dayjs/locale/ru";

const categoryOptions = CATEGORIES.map((c) => ({ value: c.key, label: `${c.emoji} ${c.label}` }));
const necessityOptions = Object.entries(NECESSITY).map(([value, v]) => ({
  value,
  label: `${v.emoji} ${v.label}`,
}));
const regularityOptions = Object.entries(REGULARITY).map(([value, v]) => ({
  value,
  label: `${v.emoji} ${v.label}`,
}));
const goalOptions = Object.entries(GOAL_IMPACT).map(([value, v]) => ({ value, label: v.label }));

export function ExpenseEditModal({
  expense,
  onClose,
  onSaved,
}: {
  expense: Expense | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<Expense | null>(expense);

  useEffect(() => setForm(expense), [expense]);

  const mutation = useMutation({
    mutationFn: (patch: ExpenseUpdate) => api.updateExpense(expense!.id, patch),
    onSuccess: () => {
      notifications.show({ color: "teal", title: "Сохранено", message: "Трата обновлена" });
      onSaved();
      onClose();
    },
    onError: (e: Error) =>
      notifications.show({ color: "red", title: "Ошибка", message: e.message }),
  });

  function patch<K extends keyof Expense>(key: K, value: Expense[K]) {
    setForm((f) => (f ? { ...f, [key]: value } : f));
  }

  function save() {
    if (!form) return;
    mutation.mutate({
      name: form.name,
      merchant: form.merchant,
      amount: form.amount,
      spent_on: form.spent_on,
      category: form.category,
      necessity: form.necessity,
      regularity: form.regularity,
      goal_impact: form.goal_impact,
    });
  }

  return (
    <Modal
      opened={!!expense}
      onClose={onClose}
      title="Редактировать трату"
      centered
      radius="lg"
    >
      {form && (
        <Stack gap="sm">
          <TextInput
            label="Название"
            value={form.name}
            onChange={(e) => patch("name", e.currentTarget.value)}
          />
          <NumberInput
            label="Сумма, ₽"
            value={form.amount}
            onChange={(v) => patch("amount", typeof v === "number" ? v : Number(v) || 0)}
            min={0}
            decimalScale={2}
            thousandSeparator=" "
          />
          <DatePickerInput
            label="Дата траты"
            locale="ru"
            valueFormat="D MMMM YYYY"
            value={dayjs(form.spent_on).toDate()}
            onChange={(d) => d && patch("spent_on", dayjs(d).format("YYYY-MM-DD"))}
            maxDate={new Date()}
            popoverProps={{ withinPortal: true }}
          />
          <Select
            label="Категория"
            data={categoryOptions}
            value={form.category}
            onChange={(v) => v && patch("category", v)}
            searchable
            checkIconPosition="right"
            comboboxProps={{ withinPortal: true }}
          />
          <Select
            label="Резонность"
            data={necessityOptions}
            value={form.necessity}
            onChange={(v) => v && patch("necessity", v as Expense["necessity"])}
            comboboxProps={{ withinPortal: true }}
          />
          <Select
            label="Регулярность"
            data={regularityOptions}
            value={form.regularity}
            onChange={(v) => v && patch("regularity", v as Expense["regularity"])}
            comboboxProps={{ withinPortal: true }}
          />
          <Select
            label="Влияние на цель"
            data={goalOptions}
            value={form.goal_impact}
            onChange={(v) => v && patch("goal_impact", v as Expense["goal_impact"])}
            comboboxProps={{ withinPortal: true }}
          />
          <TextInput
            label="Продавец"
            value={form.merchant ?? ""}
            onChange={(e) => patch("merchant", e.currentTarget.value)}
          />
          <Group justify="flex-end" mt="xs">
            <Button variant="subtle" color="gray" onClick={onClose}>
              Отмена
            </Button>
            <Button color="teal" onClick={save} loading={mutation.isPending}>
              Сохранить
            </Button>
          </Group>
        </Stack>
      )}
    </Modal>
  );
}
