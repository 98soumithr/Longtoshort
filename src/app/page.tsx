"use client";

import { useState } from "react";
import PromptForm from "@/components/PromptForm";
import Editor from "@/components/Editor";
import type {
  GenerateScriptResponse,
  PexelsVideoResult,
  Project,
  Scene,
} from "@/lib/types";
import { uid } from "@/lib/id";
import { gradientForIndex } from "@/lib/palette";
import { estimateDuration } from "@/lib/tts";

type Status = "idle" | "script" | "videos" | "error";

export default function Home() {
  const [project, setProject] = useState<Project | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [statusText, setStatusText] = useState("");
  const [error, setError] = useState("");

  async function handleGenerate(prompt: string) {
    setError("");
    try {
      setStatus("script");
      setStatusText("Writing the script…");
      const scriptRes = await fetch("/api/generateScript", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      if (!scriptRes.ok) throw new Error("Could not generate a script.");
      const script: GenerateScriptResponse = await scriptRes.json();

      setStatus("videos");
      setStatusText("Finding background clips…");
      const keywords = script.scenes.map((s) => s.keyword);
      let videos: PexelsVideoResult[] = [];
      try {
        const vidRes = await fetch("/api/fetchVideos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ keywords }),
        });
        if (vidRes.ok) videos = (await vidRes.json()).videos ?? [];
      } catch {
        /* gradients will be used */
      }

      const scenes: Scene[] = script.scenes.map((s, i) => ({
        id: uid(),
        narration: s.narration,
        caption: s.caption,
        keyword: s.keyword,
        duration: estimateDuration(s.narration),
        videoUrl: videos[i]?.url ?? undefined,
        gradient: gradientForIndex(i),
      }));

      setProject({ prompt, title: script.title, scenes });
      setStatus("idle");
    } catch (e) {
      setStatus("error");
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }

  if (project) {
    return (
      <Editor
        project={project}
        onChange={setProject}
        onReset={() => {
          setProject(null);
          setStatus("idle");
        }}
      />
    );
  }

  return (
    <PromptForm
      busy={status === "script" || status === "videos"}
      statusText={statusText}
      error={status === "error" ? error : ""}
      onSubmit={handleGenerate}
    />
  );
}
