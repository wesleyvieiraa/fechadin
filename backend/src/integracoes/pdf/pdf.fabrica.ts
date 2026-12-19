import { env } from "../../config/env";
import type { ProvedorPdf } from "./pdf";
import { provedorChromium } from "./chromium.adapter";
import { provedorFalso } from "./pdf.falso";

export const provedorPdf: ProvedorPdf = env.NODE_ENV === "test" ? provedorFalso : provedorChromium;
