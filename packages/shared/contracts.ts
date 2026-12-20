export type Lab = "logic" | "network" | "morse" | "radio" | "crypto";
export interface Mission {
  lab: Lab;
  title: string;
  description: string;
  difficulty: "Découverte" | "Intermédiaire" | "Avancé";
  skill: string;
  hints: string[];
  initial?: Record<string, unknown>;
}
export interface Result {
  skill: string;
  success: boolean;
  detail: string;
}
export interface LabContext<State> {
  user: { id: number; username: string } | null;
  project: State | null;
  save(data: State): Promise<void>;
  record(skill: string, success: boolean, detail: string): Promise<void>;
  transfer(lab: Lab, data: unknown): void;
  notify(message: string): void;
}
