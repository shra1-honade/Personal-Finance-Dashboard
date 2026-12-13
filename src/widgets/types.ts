import type { ComponentType } from "react";
import type { DB } from "@/db/client";

export interface WidgetContext { db: DB; now: Date }

/**
 * A dashboard widget. `load` runs on the server and must return serializable data;
 * `Component` renders it on the client. Add a widget: new folder + one line in registry.ts.
 */
export interface WidgetDefinition<Config = Record<string, never>, Data = unknown> {
  type: string;
  title: string;
  description: string;
  size: "sm" | "md" | "lg";
  defaultConfig: Config;
  load(ctx: WidgetContext, config: Config): Data | Promise<Data>;
  Component: ComponentType<{ data: Data; config: Config }>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyWidget = WidgetDefinition<any, any>;

export const defineWidget = <C, D>(w: WidgetDefinition<C, D>) => w;
