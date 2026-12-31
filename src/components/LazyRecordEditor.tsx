import { lazy } from "react";

export const RecordEditor = lazy(() =>
  import("./RecordEditor").then((module) => ({
    default: module.RecordEditor,
  })),
);
