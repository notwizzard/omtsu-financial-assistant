import {
  Box,
  Button,
  Card,
  Group,
  Progress,
  Radio,
  Stack,
  Text,
  Textarea,
  ThemeIcon,
  Title,
} from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";
import {
  IconCamera,
  IconFileSpreadsheet,
  IconBuildingBank,
  IconSparkles,
} from "@tabler/icons-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { api } from "../api/client";
import type { OnboardingProfile } from "../api/types";
import { PwaInstallCard } from "../components/PwaInstallCard";
import { Screen } from "../components/Screen";

const INCOME = [
  { value: "<50k", label: "до 50 тыс ₽" },
  { value: "50-100k", label: "50–100 тыс ₽" },
  { value: "100-200k", label: "100–200 тыс ₽" },
  { value: "200-400k", label: "200–400 тыс ₽" },
  { value: ">400k", label: "более 400 тыс ₽" },
  { value: "skip", label: "Не хочу указывать" },
];

const GOALS = [
  { value: "save_cushion", label: "Накопить подушку безопасности", emoji: "🛟" },
  { value: "pay_off_debt", label: "Закрыть долги и кредиты", emoji: "💳" },
  { value: "big_purchase", label: "Накопить на крупную покупку", emoji: "🎯" },
  { value: "invest", label: "Инвестировать и растить капитал", emoji: "📈" },
  { value: "just_track", label: "Просто следить за тратами", emoji: "👀" },
];

const INTENSITY = [
  { value: "relaxed", label: "Расслабленно", emoji: "🌿" },
  { value: "balanced", label: "Сбалансированно", emoji: "⚖️" },
  { value: "strict", label: "Строго", emoji: "🔒" },
];

const HOUSEHOLD = [
  { value: "single", label: "Один / одна" },
  { value: "couple", label: "В паре" },
  { value: "family_kids", label: "Семья с детьми" },
  { value: "skip", label: "Не указывать" },
];

function RadioCards({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string; emoji?: string }[];
}) {
  return (
    <Radio.Group value={value} onChange={onChange}>
      <Stack gap="xs">
        {options.map((o) => (
          <Card
            key={o.value}
            withBorder
            padding="sm"
            radius="md"
            onClick={() => onChange(o.value)}
            style={{
              cursor: "pointer",
              borderColor:
                value === o.value
                  ? "var(--mantine-color-teal-5)"
                  : "var(--mantine-color-gray-3)",
              background:
                value === o.value ? "var(--mantine-color-teal-0)" : undefined,
            }}
          >
            <Group justify="space-between" wrap="nowrap">
              <Group gap="sm" wrap="nowrap">
                {o.emoji && <Text size="lg">{o.emoji}</Text>}
                <Text fw={500}>{o.label}</Text>
              </Group>
              <Radio value={o.value} color="teal" />
            </Group>
          </Card>
        ))}
      </Stack>
    </Radio.Group>
  );
}

const TOTAL_STEPS = 5;

export function OnboardingScreen() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const [profile, setProfile] = useState<OnboardingProfile>({
    income_band: "skip",
    primary_goal: "just_track",
    saving_intensity: "balanced",
    household: "skip",
    weak_spots: "",
    notes: "",
  });

  const patch = (p: Partial<OnboardingProfile>) =>
    setProfile((prev) => ({ ...prev, ...p }));

  async function finish() {
    setSaving(true);
    try {
      await api.saveOnboarding(profile);
      await qc.invalidateQueries({ queryKey: ["me"] });
      nav("/upload", { replace: true });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <Stack gap="lg" pt="md">
        <Progress value={((step + 1) / TOTAL_STEPS) * 100} color="teal" size="sm" radius="xl" />

        {step === 0 && (
          <Stack gap="md">
            <Group gap="sm">
              <ThemeIcon size={44} radius="xl" color="teal" variant="light">
                <IconSparkles size={26} />
              </ThemeIcon>
              <Title order={2}>Привет! Я — ФинАссистент</Title>
            </Group>
            <Text c="dimmed">
              Помогаю понять, куда уходят деньги, и подсказываю, где можно не
              переплачивать. Вот что я умею принимать:
            </Text>
            <Stack gap="sm">
              <HowTo
                icon={<IconCamera size={22} />}
                title="Скриншоты трат"
                text="Чеки, экран оплаты, скрин из приложения банка — можно сразу несколько."
              />
              <HowTo
                icon={<IconFileSpreadsheet size={22} />}
                title="Таблицы с тратами"
                text="CSV или Excel — например, ваш личный учёт расходов."
              />
              <HowTo
                icon={<IconBuildingBank size={22} />}
                title="Выгрузки из банка"
                text="Выписка PDF или таблица из мобильного банка — разберу построчно."
              />
            </Stack>
            <PwaInstallCard />

            <Text size="sm" c="dimmed">
              Чтобы оценки были точнее, задам пару вопросов о вас. Это займёт
              меньше минуты.
            </Text>
          </Stack>
        )}

        {step === 1 && (
          <Stack gap="md">
            <Title order={2}>Какой у вас примерный доход?</Title>
            <Text c="dimmed" size="sm">
              Нужно, чтобы понимать, что для вас крупная трата, а что мелочь.
            </Text>
            <RadioCards
              value={profile.income_band}
              onChange={(v) => patch({ income_band: v as OnboardingProfile["income_band"] })}
              options={INCOME}
            />
          </Stack>
        )}

        {step === 2 && (
          <Stack gap="md">
            <Title order={2}>Какая у вас финансовая цель?</Title>
            <Text c="dimmed" size="sm">
              Буду оценивать, приближают траты к цели или отдаляют.
            </Text>
            <RadioCards
              value={profile.primary_goal}
              onChange={(v) => patch({ primary_goal: v as OnboardingProfile["primary_goal"] })}
              options={GOALS}
            />
          </Stack>
        )}

        {step === 3 && (
          <Stack gap="md">
            <Title order={2}>Насколько строго экономим?</Title>
            <RadioCards
              value={profile.saving_intensity}
              onChange={(v) =>
                patch({ saving_intensity: v as OnboardingProfile["saving_intensity"] })
              }
              options={INTENSITY}
            />
            <Box mt="sm">
              <Text fw={600} mb="xs">
                Состав семьи
              </Text>
              <RadioCards
                value={profile.household}
                onChange={(v) => patch({ household: v as OnboardingProfile["household"] })}
                options={HOUSEHOLD}
              />
            </Box>
          </Stack>
        )}

        {step === 4 && (
          <Stack gap="md">
            <Title order={2}>Что-то ещё, что мне стоит знать?</Title>
            <Textarea
              label="Слабые места в тратах"
              placeholder="Например: доставка еды, такси, спонтанные покупки на маркетплейсах"
              autosize
              minRows={2}
              value={profile.weak_spots}
              onChange={(e) => patch({ weak_spots: e.currentTarget.value })}
            />
            <Textarea
              label="Дополнительно (необязательно)"
              placeholder="Любой контекст: коплю на отпуск, плачу ипотеку, веган и т.п."
              autosize
              minRows={2}
              value={profile.notes}
              onChange={(e) => patch({ notes: e.currentTarget.value })}
            />
          </Stack>
        )}

        <Group justify="space-between" mt="md">
          <Button
            variant="subtle"
            color="gray"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0 || saving}
          >
            Назад
          </Button>
          {step < TOTAL_STEPS - 1 ? (
            <Button color="teal" onClick={() => setStep((s) => s + 1)}>
              Далее
            </Button>
          ) : (
            <Button color="teal" onClick={finish} loading={saving}>
              Начать
            </Button>
          )}
        </Group>
      </Stack>
    </Screen>
  );
}

function HowTo({
  icon,
  title,
  text,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <Card withBorder padding="sm" radius="md">
      <Group gap="sm" wrap="nowrap" align="flex-start">
        <ThemeIcon size={38} radius="md" color="teal" variant="light">
          {icon}
        </ThemeIcon>
        <Box>
          <Text fw={600}>{title}</Text>
          <Text size="sm" c="dimmed">
            {text}
          </Text>
        </Box>
      </Group>
    </Card>
  );
}
