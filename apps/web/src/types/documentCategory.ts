export type CategoryColor =
  | "orange"
  | "purple"
  | "red"
  | "green"
  | "blue"
  | "amber"
  | "gray";

export interface DocumentCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon?: string;
  color?: CategoryColor | string;
  documentCount: number;
  createdAt?: string;
}

export type CategoryFormData = {
  name: string;
  slug: string;
  description: string;
  icon?: string;
  color?: CategoryColor | string;
};
