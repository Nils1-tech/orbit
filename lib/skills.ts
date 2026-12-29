/* Task skills: one tap sets up the message for a common job, so the first answer is closer
   to what's wanted. The chip puts its `template` in the box; {text} is where the user's own
   words go. */
import { AlignLeft, ClipboardList, Languages, Layers, Lightbulb, ListChecks, NotebookPen, Reply, Shapes, Sparkles, type LucideIcon } from "lucide-react";
import type { ModeId } from "./types";

export type Skill = {
  id: string;
  label: string;
  icon: LucideIcon;
  /** The modes that offer it. */
  modes: ModeId[];
  template: string;
};

/** Stands where the user's words go when they haven't written any yet. */
export const SKILL_BLANK = "(describe what you need here)";

export const SKILLS: Skill[] = [
  { id: "reply", label: "Draft a reply", icon: Reply, modes: ["everyday"], template: "Draft a polite, professional reply to this message. Keep it concise:\n\n{text}" },
  { id: "polish", label: "Make it professional", icon: Sparkles, modes: ["everyday"], template: "Rewrite this to sound clear, confident and professional, without changing the meaning:\n\n{text}" },
  { id: "plan", label: "Notes to plan", icon: ClipboardList, modes: ["everyday"], template: "Turn these notes into a clear step-by-step action plan with owners and deadlines where possible:\n\n{text}" },
  { id: "meeting", label: "Meeting notes", icon: NotebookPen, modes: ["everyday"], template: "Turn this transcript or rough notes into clean meeting minutes with decisions and action items:\n\n{text}" },
  { id: "ideas", label: "Brainstorm", icon: Shapes, modes: ["everyday", "research"], template: "Brainstorm 10 creative ideas for:\n\n{text}" },
  { id: "translate", label: "Translate", icon: Languages, modes: ["everyday"], template: "Translate this to English (and tell me the original language). Keep the tone:\n\n{text}" },
  { id: "eli", label: "Explain simply", icon: Lightbulb, modes: ["study", "research"], template: "Explain this simply, like I'm 15, with a short example:\n\n{text}" },
  { id: "flashcards", label: "Make flashcards", icon: Layers, modes: ["study"], template: "Turn this into 8 question-and-answer flashcards for studying:\n\n{text}" },
  { id: "quiz", label: "Quiz me", icon: ListChecks, modes: ["study"], template: "Create a 5-question quiz (with answers at the end) to test my understanding of:\n\n{text}" },
  { id: "summary", label: "Summarize", icon: AlignLeft, modes: ["study", "research", "everyday"], template: "Summarize this into 5 clear bullet points, keeping the key facts:\n\n{text}" },
];

export function applySkill(skill: Skill, text: string): string {
  return skill.template.replace("{text}", text.trim() || SKILL_BLANK);
}
