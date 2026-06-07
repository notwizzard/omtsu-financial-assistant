import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Card,
  Checkbox,
  Group,
  Image,
  Stack,
  Text,
  Textarea,
  ThemeIcon,
  Title,
} from "@mantine/core";
import { Dropzone, FileWithPath } from "@mantine/dropzone";
import { DatePickerInput } from "@mantine/dates";
import { notifications } from "@mantine/notifications";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IconCheck,
  IconClockHour4,
  IconExclamationCircle,
  IconFile,
  IconPhoto,
  IconUpload,
  IconX,
} from "@tabler/icons-react";
import dayjs from "dayjs";
import { useMemo, useState } from "react";

import { api } from "../api/client";
import type { Upload } from "../api/types";
import { Screen } from "../components/Screen";

import "dayjs/locale/ru";

const ACCEPT = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
  "text/csv",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

export function UploadScreen() {
  const qc = useQueryClient();
  const [files, setFiles] = useState<FileWithPath[]>([]);
  const [comment, setComment] = useState("");
  const [dateFromDoc, setDateFromDoc] = useState(false);
  const [spentOn, setSpentOn] = useState<Date | null>(new Date());

  const uploadsQuery = useQuery({
    queryKey: ["uploads"],
    queryFn: api.listUploads,
    refetchInterval: (q) => {
      const data = q.state.data as Upload[] | undefined;
      const busy = data?.some((u) => u.status === "pending" || u.status === "processing");
      return busy ? 2500 : false;
    },
  });

  const mutation = useMutation({
    mutationFn: (form: FormData) => api.createUpload(form),
    onSuccess: () => {
      notifications.show({
        color: "teal",
        title: "Загружено",
        message: "Анализирую траты — это займёт несколько секунд",
        icon: <IconCheck size={18} />,
      });
      setFiles([]);
      setComment("");
      qc.invalidateQueries({ queryKey: ["uploads"] });
    },
    onError: (e: Error) => {
      notifications.show({ color: "red", title: "Не получилось", message: e.message });
    },
  });

  const previews = useMemo(
    () =>
      files.map((f) => ({
        file: f,
        isImage: f.type.startsWith("image/"),
        url: f.type.startsWith("image/") ? URL.createObjectURL(f) : null,
      })),
    [files]
  );

  function removeFile(idx: number) {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  }

  function submit() {
    if (files.length === 0) return;
    const form = new FormData();
    files.forEach((f) => form.append("files", f, f.name));
    if (comment.trim()) form.append("comment", comment.trim());
    form.append("date_from_document", String(dateFromDoc));
    if (!dateFromDoc && spentOn) {
      form.append("spent_on", dayjs(spentOn).format("YYYY-MM-DD"));
    }
    mutation.mutate(form);
  }

  return (
    <Screen>
      <Stack gap="lg" pt="xs">
        <Box>
          <Title order={1}>Добавить трату</Title>
          <Text c="dimmed" size="sm">
            Загрузите чек, скриншот, таблицу или выписку из банка
          </Text>
        </Box>

        <Dropzone
          onDrop={(dropped) => setFiles((prev) => [...prev, ...dropped])}
          accept={ACCEPT}
          maxSize={15 * 1024 ** 2}
          multiple
          radius="lg"
          style={{ borderStyle: "dashed", borderWidth: 2, padding: 24 }}
        >
          <Stack align="center" gap="xs" mih={120} justify="center">
            <Dropzone.Accept>
              <ThemeIcon size={56} radius="xl" color="teal" variant="light">
                <IconUpload size={30} />
              </ThemeIcon>
            </Dropzone.Accept>
            <Dropzone.Reject>
              <ThemeIcon size={56} radius="xl" color="red" variant="light">
                <IconX size={30} />
              </ThemeIcon>
            </Dropzone.Reject>
            <Dropzone.Idle>
              <ThemeIcon size={56} radius="xl" color="teal" variant="light">
                <IconPhoto size={30} />
              </ThemeIcon>
            </Dropzone.Idle>
            <Text fw={600}>Нажмите, чтобы выбрать файлы</Text>
            <Text size="xs" c="dimmed" ta="center">
              Фото, PDF, CSV или Excel · можно несколько · до 15 МБ
            </Text>
          </Stack>
        </Dropzone>

        {previews.length > 0 && (
          <Group gap="sm">
            {previews.map((p, idx) => (
              <Card key={idx} withBorder padding={4} radius="md" pos="relative" w={84}>
                <ActionIcon
                  size="sm"
                  color="red"
                  variant="filled"
                  radius="xl"
                  pos="absolute"
                  top={-8}
                  right={-8}
                  style={{ zIndex: 2 }}
                  onClick={() => removeFile(idx)}
                >
                  <IconX size={12} />
                </ActionIcon>
                {p.isImage && p.url ? (
                  <Image src={p.url} h={72} w={72} radius="sm" fit="cover" />
                ) : (
                  <Stack align="center" justify="center" h={72} gap={2}>
                    <IconFile size={26} />
                    <Text size="9px" lineClamp={1} ta="center">
                      {p.file.name}
                    </Text>
                  </Stack>
                )}
              </Card>
            ))}
          </Group>
        )}

        <Textarea
          label="Комментарий (необязательно)"
          placeholder="Например: совместный ужин, делим на двоих"
          autosize
          minRows={2}
          value={comment}
          onChange={(e) => setComment(e.currentTarget.value)}
        />

        <Card withBorder padding="md" radius="md">
          <Stack gap="sm">
            <Checkbox
              checked={dateFromDoc}
              onChange={(e) => setDateFromDoc(e.currentTarget.checked)}
              color="teal"
              label="Дата трат указана в самом документе"
              description="Я возьму дату каждой траты прямо из файла"
            />
            {!dateFromDoc && (
              <DatePickerInput
                label="Дата траты"
                locale="ru"
                valueFormat="D MMMM YYYY"
                value={spentOn}
                onChange={setSpentOn}
                maxDate={new Date()}
                popoverProps={{ withinPortal: true }}
              />
            )}
          </Stack>
        </Card>

        <Button
          size="lg"
          color="teal"
          fullWidth
          leftSection={<IconUpload size={20} />}
          disabled={files.length === 0}
          loading={mutation.isPending}
          onClick={submit}
        >
          Загрузить и проанализировать
        </Button>

        {(uploadsQuery.data?.length ?? 0) > 0 && (
          <Box>
            <Title order={3} mb="sm">
              Недавние загрузки
            </Title>
            <Stack gap="xs">
              {uploadsQuery.data!.map((u) => (
                <UploadRow key={u.id} upload={u} />
              ))}
            </Stack>
          </Box>
        )}
      </Stack>
    </Screen>
  );
}

function UploadRow({ upload }: { upload: Upload }) {
  const status = {
    pending: { color: "gray", label: "В очереди", icon: <IconClockHour4 size={14} /> },
    processing: { color: "blue", label: "Анализирую…", icon: <IconClockHour4 size={14} /> },
    done: { color: "teal", label: "Готово", icon: <IconCheck size={14} /> },
    failed: { color: "red", label: "Ошибка", icon: <IconExclamationCircle size={14} /> },
  }[upload.status];

  return (
    <Card withBorder padding="sm" radius="md">
      <Group justify="space-between" wrap="nowrap">
        <Group gap="sm" wrap="nowrap">
          <ThemeIcon variant="light" color={status.color} radius="md" size={38}>
            {status.icon}
          </ThemeIcon>
          <Box>
            <Text fw={500} size="sm">
              {upload.files.length} файл(ов)
              {upload.comment ? ` · ${upload.comment}` : ""}
            </Text>
            <Text size="xs" c="dimmed">
              {dayjs(upload.created_at).locale("ru").format("D MMM, HH:mm")}
            </Text>
          </Box>
        </Group>
        <Badge color={status.color} variant="light">
          {status.label}
        </Badge>
      </Group>
      {upload.status === "failed" && upload.error && (
        <Text size="xs" c="red" mt={6}>
          {upload.error}
        </Text>
      )}
    </Card>
  );
}
