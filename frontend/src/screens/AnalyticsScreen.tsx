import { AreaChart, DonutChart } from "@mantine/charts";
import {
  Box,
  Button,
  Card,
  Center,
  Chip,
  Group,
  Loader,
  Progress,
  ScrollArea,
  SegmentedControl,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { useQuery } from "@tanstack/react-query";
import {
  IconAlertTriangle,
  IconArrowDownRight,
  IconArrowUpRight,
  IconCalendarSearch,
  IconInfoCircle,
  IconMoodCheck,
  IconReceipt2,
} from "@tabler/icons-react";
import dayjs from "dayjs";
import { useMemo, useState } from "react";

import { api } from "../api/client";
import type { Signal } from "../api/types";
import { ExpenseList } from "../components/ExpenseList";
import { Screen } from "../components/Screen";
import {
  CATEGORIES,
  CHART_COLORS,
  GOAL_IMPACT,
  NECESSITY,
  category,
} from "../lib/categories";
import { compactMoney, money, percent } from "../lib/format";

import "dayjs/locale/ru";

type Preset = "week" | "month" | "quarter" | "year" | "custom";

function presetRange(preset: Preset): { start: Date; end: Date } {
  const end = dayjs().endOf("day");
  const map: Record<Exclude<Preset, "custom">, dayjs.Dayjs> = {
    week: end.subtract(6, "day"),
    month: end.subtract(29, "day"),
    quarter: end.subtract(89, "day"),
    year: end.subtract(364, "day"),
  };
  const start = preset === "custom" ? end.subtract(29, "day") : map[preset];
  return { start: start.startOf("day").toDate(), end: end.toDate() };
}

export function AnalyticsScreen() {
  const [preset, setPreset] = useState<Preset>("month");
  const [customRange, setCustomRange] = useState<[Date | null, Date | null]>([null, null]);
  const [cats, setCats] = useState<string[]>([]);

  const { start, end } = useMemo(() => {
    if (preset === "custom" && customRange[0] && customRange[1]) {
      return { start: customRange[0], end: customRange[1] };
    }
    return presetRange(preset);
  }, [preset, customRange]);

  const startStr = dayjs(start).format("YYYY-MM-DD");
  const endStr = dayjs(end).format("YYYY-MM-DD");

  const { data, isLoading } = useQuery({
    queryKey: ["summary", startStr, endStr, cats],
    queryFn: () =>
      api.analyticsSummary({ start: startStr, end: endStr, categories: cats }),
  });

  // Overall data range — used to rescue the "empty period" case (e.g. a receipt
  // carried an old date that falls outside the default last-30-days window).
  const { data: range } = useQuery({ queryKey: ["range"], queryFn: api.analyticsRange });

  function showWholeRange() {
    if (range?.min && range?.max) {
      setCustomRange([dayjs(range.min).toDate(), dayjs(range.max).toDate()]);
      setPreset("custom");
    }
  }

  const outOfWindow =
    !!range && range.count > 0 && !!data && data.count === 0 && !!range.min && !!range.max;

  const donutData = useMemo(
    () =>
      (data?.by_category ?? []).slice(0, 8).map((b) => ({
        name: b.label,
        value: Math.round(b.amount),
        color: CHART_COLORS[b.key] ?? "#adb5bd",
      })),
    [data]
  );

  const areaData = useMemo(
    () =>
      (data?.timeseries ?? []).map((p) => ({
        date: dayjs(p.date).locale("ru").format("D MMM"),
        Расходы: Math.round(p.amount),
      })),
    [data]
  );

  return (
    <Screen>
      <Stack gap="md" pt="xs">
        <Title order={1}>Аналитика</Title>

        <SegmentedControl
          fullWidth
          color="teal"
          value={preset}
          onChange={(v) => setPreset(v as Preset)}
          data={[
            { label: "Неделя", value: "week" },
            { label: "Месяц", value: "month" },
            { label: "3 мес", value: "quarter" },
            { label: "Год", value: "year" },
            { label: "Период", value: "custom" },
          ]}
        />

        {preset === "custom" && (
          <DatePickerInput
            type="range"
            locale="ru"
            valueFormat="D MMM"
            placeholder="Выберите даты"
            value={customRange}
            onChange={setCustomRange}
            maxDate={new Date()}
            popoverProps={{ withinPortal: true }}
          />
        )}

        <ScrollArea type="never">
          <Chip.Group multiple value={cats} onChange={setCats}>
            <Group gap="xs" wrap="nowrap">
              {CATEGORIES.map((c) => (
                <Chip key={c.key} value={c.key} size="sm" color="teal" variant="outline">
                  {c.emoji} {c.label}
                </Chip>
              ))}
            </Group>
          </Chip.Group>
        </ScrollArea>

        {isLoading || !data ? (
          <Center h={240}>
            <Loader color="teal" />
          </Center>
        ) : data.count === 0 ? (
          outOfWindow ? (
            <OutOfRangeBanner
              min={range!.min!}
              max={range!.max!}
              count={range!.count}
              onShow={showWholeRange}
            />
          ) : (
            <EmptyState />
          )
        ) : (
          <>
            <KpiRow
              total={data.total}
              change={data.total_change_pct}
              avg={data.avg_check}
              count={data.count}
            />

            {data.signals.length > 0 && (
              <Stack gap="xs">
                {data.signals.map((s, i) => (
                  <SignalCard key={i} signal={s} />
                ))}
              </Stack>
            )}

            <Card withBorder>
              <Text fw={600} mb="md">
                Динамика расходов
              </Text>
              <AreaChart
                h={180}
                data={areaData}
                dataKey="date"
                series={[{ name: "Расходы", color: "teal.6" }]}
                curveType="monotone"
                withGradient
                withDots={false}
                gridAxis="y"
                valueFormatter={(v) => compactMoney(v)}
                tickLine="none"
              />
            </Card>

            <Card withBorder>
              <Text fw={600} mb="md">
                Структура по категориям
              </Text>
              <Group justify="center">
                <DonutChart
                  data={donutData}
                  size={190}
                  thickness={28}
                  withTooltip
                  tooltipDataSource="segment"
                  chartLabel={compactMoney(data.total)}
                  valueFormatter={(v) => money(v)}
                />
              </Group>
              <Stack gap={6} mt="md">
                {data.by_category.slice(0, 6).map((b) => (
                  <CategoryBar key={b.key} bucket={b} />
                ))}
              </Stack>
            </Card>

            <NecessityCard data={data.by_necessity} />

            <GoalImpactCard data={data.by_goal_impact} />

            {data.top_merchants.length > 0 && (
              <Card withBorder>
                <Text fw={600} mb="sm">
                  Где тратите больше всего
                </Text>
                <Stack gap="xs">
                  {data.top_merchants.slice(0, 5).map((m) => (
                    <Group key={m.key} justify="space-between">
                      <Text size="sm" lineClamp={1}>
                        {m.label}
                      </Text>
                      <Text size="sm" fw={600}>
                        {money(m.amount)}
                      </Text>
                    </Group>
                  ))}
                </Stack>
              </Card>
            )}

            <ExpenseList start={startStr} end={endStr} cats={cats} />
          </>
        )}
      </Stack>
    </Screen>
  );
}

function KpiRow({
  total,
  change,
  avg,
  count,
}: {
  total: number;
  change: number | null;
  avg: number;
  count: number;
}) {
  const up = (change ?? 0) > 0;
  return (
    <Card withBorder>
      <Group justify="space-between" align="flex-start">
        <Box>
          <Text size="xs" c="dimmed">
            Всего за период
          </Text>
          <Text fw={800} fz={30} lh={1.1}>
            {money(total)}
          </Text>
        </Box>
        {change !== null && (
          <Group
            gap={4}
            c={up ? "red.6" : "teal.6"}
            style={{ background: "var(--mantine-color-gray-0)", padding: "4px 8px", borderRadius: 12 }}
          >
            {up ? <IconArrowUpRight size={16} /> : <IconArrowDownRight size={16} />}
            <Text size="sm" fw={600}>
              {percent(change)}
            </Text>
          </Group>
        )}
      </Group>
      <Group mt="md" gap="xl">
        <Box>
          <Text size="xs" c="dimmed">
            Средний чек
          </Text>
          <Text fw={600}>{money(avg)}</Text>
        </Box>
        <Box>
          <Text size="xs" c="dimmed">
            Трат
          </Text>
          <Text fw={600}>{count}</Text>
        </Box>
      </Group>
    </Card>
  );
}

function CategoryBar({
  bucket,
}: {
  bucket: { key: string; label: string; amount: number; share: number };
}) {
  const meta = category(bucket.key);
  return (
    <Box>
      <Group justify="space-between" mb={2}>
        <Text size="sm">
          {meta.emoji} {bucket.label}
        </Text>
        <Text size="sm" fw={600}>
          {money(bucket.amount)}
        </Text>
      </Group>
      <Progress value={bucket.share * 100} color={meta.color} size="sm" radius="xl" />
    </Box>
  );
}

function NecessityCard({
  data,
}: {
  data: { key: string; label: string; amount: number; share: number }[];
}) {
  return (
    <Card withBorder>
      <Text fw={600} mb="sm">
        Резонность трат
      </Text>
      <Progress.Root size={22} radius="xl">
        {data.map((b) => {
          const meta = NECESSITY[b.key];
          return (
            <Progress.Section
              key={b.key}
              value={b.share * 100}
              color={meta?.color ?? "gray"}
            />
          );
        })}
      </Progress.Root>
      <Group mt="sm" gap="lg">
        {data.map((b) => {
          const meta = NECESSITY[b.key];
          return (
            <Group key={b.key} gap={6}>
              <Box
                w={10}
                h={10}
                style={{
                  borderRadius: 3,
                  background: `var(--mantine-color-${meta?.color ?? "gray"}-5)`,
                }}
              />
              <Text size="xs">
                {meta?.label ?? b.label} · {Math.round(b.share * 100)}%
              </Text>
            </Group>
          );
        })}
      </Group>
    </Card>
  );
}

function GoalImpactCard({
  data,
}: {
  data: { key: string; label: string; amount: number; share: number }[];
}) {
  const harmful = data.find((d) => d.key === "harmful");
  return (
    <Card withBorder>
      <Group justify="space-between" mb="sm">
        <Text fw={600}>Влияние на цель</Text>
        {harmful && harmful.share > 0 && (
          <Text size="xs" c="red.6" fw={600}>
            против цели: {money(harmful.amount)}
          </Text>
        )}
      </Group>
      <Progress.Root size={22} radius="xl">
        {data.map((b) => (
          <Progress.Section
            key={b.key}
            value={b.share * 100}
            color={GOAL_IMPACT[b.key]?.color ?? "gray"}
          />
        ))}
      </Progress.Root>
      <Group mt="sm" gap="lg">
        {data.map((b) => (
          <Group key={b.key} gap={6}>
            <Box
              w={10}
              h={10}
              style={{
                borderRadius: 3,
                background: `var(--mantine-color-${GOAL_IMPACT[b.key]?.color ?? "gray"}-5)`,
              }}
            />
            <Text size="xs">
              {GOAL_IMPACT[b.key]?.label ?? b.label} · {Math.round(b.share * 100)}%
            </Text>
          </Group>
        ))}
      </Group>
    </Card>
  );
}

function SignalCard({ signal }: { signal: Signal }) {
  const map = {
    warning: { color: "orange", icon: <IconAlertTriangle size={18} /> },
    positive: { color: "teal", icon: <IconMoodCheck size={18} /> },
    info: { color: "blue", icon: <IconInfoCircle size={18} /> },
  }[signal.level];
  return (
    <Card withBorder padding="sm" radius="md" style={{ borderLeft: `3px solid var(--mantine-color-${map.color}-5)` }}>
      <Group gap="sm" wrap="nowrap" align="flex-start">
        <ThemeIcon color={map.color} variant="light" radius="md">
          {map.icon}
        </ThemeIcon>
        <Box>
          <Text fw={600} size="sm">
            {signal.title}
          </Text>
          <Text size="xs" c="dimmed">
            {signal.detail}
          </Text>
        </Box>
      </Group>
    </Card>
  );
}

function OutOfRangeBanner({
  min,
  max,
  count,
  onShow,
}: {
  min: string;
  max: string;
  count: number;
  onShow: () => void;
}) {
  return (
    <Card withBorder>
      <Stack align="center" gap="sm" py="lg">
        <ThemeIcon size={56} radius="xl" variant="light" color="orange">
          <IconCalendarSearch size={30} />
        </ThemeIcon>
        <Text fw={600} ta="center">
          За выбранный период трат нет
        </Text>
        <Text size="sm" c="dimmed" ta="center">
          Но у вас есть {count}{" "}
          {count === 1 ? "трата" : "трат(ы)"} за период с{" "}
          <b>{dayjs(min).locale("ru").format("D MMM YYYY")}</b> по{" "}
          <b>{dayjs(max).locale("ru").format("D MMM YYYY")}</b>. Похоже, дата
          траты в документе отличается от текущего месяца.
        </Text>
        <Button color="teal" onClick={onShow} leftSection={<IconCalendarSearch size={18} />}>
          Показать весь период
        </Button>
      </Stack>
    </Card>
  );
}

function EmptyState() {
  return (
    <Card withBorder>
      <Stack align="center" gap="sm" py="xl">
        <ThemeIcon size={56} radius="xl" variant="light" color="teal">
          <IconReceipt2 size={30} />
        </ThemeIcon>
        <Text fw={600}>Пока нет данных</Text>
        <Text size="sm" c="dimmed" ta="center">
          Загрузите первый чек или выписку на вкладке «Добавить» — и здесь появится
          аналитика.
        </Text>
      </Stack>
    </Card>
  );
}
