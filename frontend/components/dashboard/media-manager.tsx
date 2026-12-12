"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ImagePlus,
  Star,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";

import { useToast } from "@/components/providers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InlineNote } from "@/components/ui/feedback";
import { Checkbox, Field, Input } from "@/components/ui/form";
import { api, errorMessage } from "@/lib/api";
import type { Media } from "@/lib/types";
import { cn } from "@/lib/utils";

const ACCEPTED = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
];
const MAX_BYTES = 25 * 1024 * 1024;
const MIN_IMAGE_WIDTH = 640;

type SelectedFile = {
  id: string;
  file: File;
  kind: "image" | "video";
  previewUrl: string | null;
  width: number | null;
  height: number | null;
  problem: string | null;
  warning: string | null;
};

function fileKind(file: File): "image" | "video" {
  return file.type.startsWith("video/") ? "video" : "image";
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function MediaManager({ propertyId, media }: { propertyId: string; media: Media[] }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<SelectedFile[]>([]);
  const [caption, setCaption] = useState("");
  const [consent, setConsent] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const filesRef = useRef<SelectedFile[]>([]);
  filesRef.current = files;

  useEffect(() => {
    return () => {
      for (const item of filesRef.current) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  function addFiles(selected: File[]) {
    if (!selected.length) return;
    setFiles((current) => {
      const room = 12 - current.length;
      if (room <= 0) {
        toast({ title: "Upload up to 12 files at a time", tone: "error" });
        return current;
      }
      if (selected.length > room) {
        toast({ title: `Only ${room} more file${room === 1 ? "" : "s"} can be added`, tone: "info" });
      }
      const next: SelectedFile[] = selected.slice(0, room).map((file, index) => {
        const kind = fileKind(file);
        const entry: SelectedFile = {
          id: `${Date.now()}-${index}-${file.name}`,
          file,
          kind,
          previewUrl: kind === "image" ? URL.createObjectURL(file) : null,
          width: null,
          height: null,
          problem: !ACCEPTED.includes(file.type)
            ? "This file type is not supported."
            : file.size > MAX_BYTES
              ? `Too large (${formatSize(file.size)}). The limit is 25 MB per file.`
              : null,
          warning: null,
        };
        if (kind === "image" && !entry.problem && entry.previewUrl) {
          const image = new window.Image();
          image.onload = () => {
            setFiles((items) =>
              items.map((item) =>
                item.id === entry.id
                  ? {
                      ...item,
                      width: image.naturalWidth,
                      height: image.naturalHeight,
                      warning:
                        image.naturalWidth < MIN_IMAGE_WIDTH
                          ? `Low resolution (${image.naturalWidth}px wide). Use at least ${MIN_IMAGE_WIDTH}px for a clear listing photo.`
                          : null,
                    }
                  : item,
              ),
            );
          };
          image.src = entry.previewUrl;
        }
        return entry;
      });
      return [...current, ...next];
    });
  }

  function chooseFiles(event: React.ChangeEvent<HTMLInputElement>) {
    addFiles(Array.from(event.target.files ?? []));
    event.target.value = "";
  }

  function removeFile(id: string) {
    setFiles((current) => {
      const target = current.find((item) => item.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return current.filter((item) => item.id !== id);
    });
  }

  async function upload(event: React.FormEvent) {
    event.preventDefault();
    if (!files.length) {
      toast({ title: "Choose at least one photo or video", tone: "error" });
      return;
    }
    const blocked = files.filter((item) => item.problem);
    if (blocked.length) {
      toast({
        title: "Some files cannot be posted",
        description: blocked.map((item) => `${item.file.name}: ${item.problem}`).join(" · "),
        tone: "error",
      });
      return;
    }
    if (!consent) {
      toast({
        title: "Confirm photo permission",
        description: "You must have permission from the owner or authorised representative to publish these files.",
        tone: "error",
      });
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      for (const item of files) form.append("files", item.file);
      if (caption.trim()) form.append("caption", caption.trim());
      form.append("confirm_photo_consent", "true");
      await api.upload(`/properties/${propertyId}/media`, form);
      await queryClient.invalidateQueries({ queryKey: ["property", propertyId] });
      await queryClient.invalidateQueries({ queryKey: ["my-properties"] });
      for (const item of files) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
      setFiles([]);
      setCaption("");
      setConsent(false);
      toast({
        title: "Media posted",
        description: "The first image becomes the primary photo when the listing has none.",
        tone: "success",
      });
    } catch (error) {
      toast({ title: "Could not upload the media", description: errorMessage(error), tone: "error" });
    } finally {
      setUploading(false);
    }
  }

  async function remove(item: Media) {
    if (!window.confirm("Delete this media from the listing? This cannot be undone.")) return;
    setDeleting(item.id);
    try {
      await api.delete(`/properties/${propertyId}/media/${item.id}`);
      await queryClient.invalidateQueries({ queryKey: ["property", propertyId] });
      await queryClient.invalidateQueries({ queryKey: ["my-properties"] });
      toast({ title: "Media removed", tone: "success" });
    } catch (error) {
      toast({ title: "Could not remove the media", description: errorMessage(error), tone: "error" });
    } finally {
      setDeleting(null);
    }
  }

  const problems = files.filter((item) => item.problem);
  const warnings = files.filter((item) => !item.problem && item.warning);
  const ready = files.length > 0 && problems.length === 0 && consent;

  return (
    <div className="space-y-4">
      {media.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {media.map((item) => (
            <li key={item.id} className="overflow-hidden rounded-xl border border-ink-900/10 bg-white">
              <div className="relative aspect-[4/3] bg-ivory-200">
                {item.kind === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.url}
                    alt={item.caption ?? "Property media"}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs font-semibold text-ink-400">
                    Video
                  </div>
                )}
                {item.is_primary ? (
                  <Badge tone="teal" className="absolute left-2 top-2">
                    <Star className="h-3 w-3" aria-hidden="true" />
                    Primary
                  </Badge>
                ) : null}
              </div>
              <div className="flex items-center justify-between gap-2 p-2.5">
                <p className="min-w-0 flex-1 truncate text-xs text-ink-500">{item.caption ?? "No caption"}</p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-terracotta-700 hover:bg-terracotta-100"
                  onClick={() => remove(item)}
                  loading={deleting === item.id}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="sr-only">Delete media</span>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-ink-900/15 bg-ivory-50 px-5 py-8 text-center">
          <ImagePlus className="h-7 w-7 text-ink-300" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-ink-700">No photos yet</p>
          <p className="mt-1 max-w-sm text-xs leading-5 text-ink-500">
            Listings with real, current photos are easier to trust. Use the camera to capture the actual property.
          </p>
        </div>
      )}

      <form onSubmit={upload} className="rounded-xl border border-ink-900/10 bg-ivory-50 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-semibold text-ink-800">
              <Upload className="h-4 w-4 text-teal-600" aria-hidden="true" />
              Add photos or video
            </p>
            <p className="mt-0.5 text-xs leading-5 text-ink-500">
              Use the camera now, or pick existing files · up to 12 files, 25 MB each.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-teal-600/30 bg-white px-3.5 py-2 text-sm font-semibold text-teal-800 transition hover:border-teal-600/60 hover:bg-teal-50">
              <Camera className="h-4 w-4" aria-hidden="true" />
              Take photo
              <input
                ref={cameraRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={chooseFiles}
                className="sr-only"
              />
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-ink-900/15 bg-white px-3.5 py-2 text-sm font-semibold text-ink-700 transition hover:border-teal-600/40 hover:bg-teal-50">
              <Video className="h-4 w-4" aria-hidden="true" />
              Record video
              <input
                ref={videoRef}
                type="file"
                accept="video/*"
                capture="environment"
                onChange={chooseFiles}
                className="sr-only"
              />
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-ink-900/15 bg-white px-3.5 py-2 text-sm font-semibold text-ink-700 transition hover:border-teal-600/40 hover:bg-teal-50">
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              Choose files
              <input
                ref={inputRef}
                type="file"
                multiple
                accept={ACCEPTED.join(",")}
                onChange={chooseFiles}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {files.length ? (
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {files.map((item) => (
              <li
                key={item.id}
                className={cn(
                  "relative overflow-hidden rounded-xl border bg-white",
                  item.problem ? "border-terracotta-400" : "border-ink-900/10",
                )}
              >
                <div className="aspect-[4/3] bg-ivory-200">
                  {item.kind === "image" && item.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.previewUrl} alt={item.file.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-1 text-ink-400">
                      <Video className="h-5 w-5" aria-hidden="true" />
                      <span className="px-2 text-center text-[11px] font-medium">Video ready</span>
                    </div>
                  )}
                </div>
                <div className="flex items-start gap-1 p-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-medium text-ink-700">{item.file.name}</p>
                    <p className="text-[11px] text-ink-400">{formatSize(item.file.size)}</p>
                    {item.problem ? (
                      <p className="mt-0.5 text-[11px] font-medium leading-4 text-terracotta-700">{item.problem}</p>
                    ) : item.warning ? (
                      <p className="mt-0.5 text-[11px] leading-4 text-amber-700">{item.warning}</p>
                    ) : (
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-teal-700">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Looks good
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFile(item.id)}
                    className="rounded-md p-1 text-ink-400 transition hover:bg-ink-100 hover:text-ink-700"
                    aria-label={`Remove ${item.file.name}`}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}

        {files.length ? (
          <div
            className={cn(
              "mt-3 rounded-xl border p-3 text-xs leading-5",
              problems.length
                ? "border-terracotta-300 bg-terracotta-50 text-terracotta-800"
                : ready
                  ? "border-teal-300 bg-teal-50 text-teal-900"
                  : "border-ink-900/10 bg-white text-ink-600",
            )}
          >
            <p className="flex items-center gap-1.5 font-semibold">
              {problems.length ? (
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              )}
              Readiness check
            </p>
            <ul className="mt-1 space-y-0.5">
              <li>
                {problems.length
                  ? `${problems.length} file${problems.length === 1 ? "" : "s"} need attention before posting.`
                  : `${files.length} file${files.length === 1 ? "" : "s"} accepted.`}
              </li>
              <li>
                {warnings.length
                  ? `${warnings.length} photo${warnings.length === 1 ? " is" : "s are"} low resolution; you can still post.`
                  : "Resolution and sizes look fine."}
              </li>
              <li>{consent ? "Permission confirmed." : "Confirm you have permission to post these files."}</li>
            </ul>
          </div>
        ) : null}

        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <Field label="Caption (optional)" htmlFor="media-caption">
            <Input
              id="media-caption"
              maxLength={255}
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
              placeholder="e.g. Sitting room and entrance"
            />
          </Field>
          <Button type="submit" loading={uploading} disabled={!files.length || problems.length > 0}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            Post media
          </Button>
        </div>

        <div className="mt-3">
          <Checkbox
            label="I have permission to publish these photos"
            description="They are of this real property, and I have the owner or representative's permission to use them."
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
            className={cn(consent && "border-teal-600 bg-teal-50")}
          />
        </div>
      </form>

      <InlineNote tone="warning">
        Do not upload photos of a different property, stock images presented as the real space, or images showing people
        without their consent. Misleading photos can lead to suspension.
      </InlineNote>
    </div>
  );
}
