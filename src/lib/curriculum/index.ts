import mathsData from "@/data/curriculum/ks3-maths.json";
import scienceData from "@/data/curriculum/ks3-science.json";
import englishData from "@/data/curriculum/ks3-english.json";
import historyData from "@/data/curriculum/ks3-history.json";
import geographyData from "@/data/curriculum/ks3-geography.json";
import computingData from "@/data/curriculum/ks3-computing.json";
import rpeData from "@/data/curriculum/ks3-rpe.json";
import type { SubjectSyllabus } from "./schema";

export const ALL_SUBJECT_SYLLABI: SubjectSyllabus[] = [
  mathsData as SubjectSyllabus,
  scienceData as SubjectSyllabus,
  englishData as SubjectSyllabus,
  historyData as SubjectSyllabus,
  geographyData as SubjectSyllabus,
  computingData as SubjectSyllabus,
  rpeData as SubjectSyllabus,
];

export function getSubjectSyllabus(
  slug: string
): SubjectSyllabus | undefined {
  return ALL_SUBJECT_SYLLABI.find((s) => s.subject.slug === slug);
}

export * from "./schema";
export * from "./themes";
export * from "./constellation-layout";
