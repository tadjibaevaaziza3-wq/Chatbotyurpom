export const CRM_RESOURCES = [
  "contacts",
  "companies",
  "deals",
  "pipelines",
  "stages",
  "activities",
  "notes",
  "tasks",
] as const;

export type CrmResource = (typeof CRM_RESOURCES)[number];

export const CRM_ACTIONS = ["read", "write", "delete"] as const;
export type CrmAction = (typeof CRM_ACTIONS)[number];

export type CrmScope = `${CrmResource}:${CrmAction}` | "*";

export const ALL_SCOPES: CrmScope[] = [
  "*",
  ...CRM_RESOURCES.flatMap((r) =>
    CRM_ACTIONS.map((a) => `${r}:${a}` as CrmScope),
  ),
];

export function scopeAllows(
  granted: string[],
  resource: CrmResource,
  action: CrmAction,
): boolean {
  if (granted.includes("*")) return true;
  if (granted.includes(`${resource}:${action}`)) return true;
  if (action === "read" && granted.includes(`${resource}:write`)) return true;
  return false;
}
