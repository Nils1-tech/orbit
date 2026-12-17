/* Task skills — one-tap presets that turn a vague need into a well-shaped prompt.
   Better answers with fewer back-and-forths (which also saves tokens). The chip
   inserts its `template` into the composer; {text} is where the user's content goes. */

export type Skill = {
  id: string;
  label: string;
  /** Emoji marker for the chip. */
  icon: string;
  /** Prompt template. {text} is replaced with the user's input (or left as a prompt). */
  template: string;
  /** Who it's mainly for — used to group chips. */
  group: "Study" | "Work" | "Everyday";
};

export const SKILLS: Skill[] = [
  // Study
  { id: "eli", label: "Explain simply", icon: "🧠", group: "Study", template: "Explain this simply, like I'm 15, with a short example:\n\n{text}" },
  { id: "flashcards", label: "Make flashcards", icon: "🗂️", group: "Study", template: "Turn this into 8 question-and-answer flashcards for studying:\n\n{text}" },
  { id: "summary", label: "Summarize", icon: "📝", group: "Study", template: "Summarize this into 5 clear bullet points, keeping the key facts:\n\n{text}" },
  { id: "quiz", label: "Quiz me", icon: "❓", group: "Study", template: "Create a 5-question quiz (with answers at the end) to test my understanding of:\n\n{text}" },

  // Work
  { id: "reply", label: "Draft a reply", icon: "✉️", group: "Work", template: "Draft a polite, professional reply to this message. Keep it concise:\n\n{text}" },
  { id: "plan", label: "Notes → plan", icon: "✅", group: "Work", template: "Turn these notes into a clear step-by-step action plan with owners and deadlines where possible:\n\n{text}" },
  { id: "polish", label: "Make it professional", icon: "✨", group: "Work", template: "Rewrite this to sound clear, confident and professional, without changing the meaning:\n\n{text}" },
  { id: "meeting", label: "Meeting notes", icon: "📋", group: "Work", template: "Turn this transcript or rough notes into clean meeting minutes with decisions and action items:\n\n{text}" },

  // Everyday
  { id: "ideas", label: "Brainstorm", icon: "💡", group: "Everyday", template: "Brainstorm 10 creative ideas for:\n\n{text}" },
  { id: "translate", label: "Translate", icon: "🌐", group: "Everyday", template: "Translate this to English (and tell me the original language). Keep the tone:\n\n{text}" },
];

export function applySkill(skill: Skill, text: string): string {
  return skill.template.replace("{text}", text.trim() || "(describe what you need here)");
}
