import { prisma } from "./prisma";

/**
 * Checks whether a teacher (internal OR external/guest) is assigned to a course
 * either as the primary Course.teacherId OR as a co-teacher in CourseTeacher.
 */
export async function isTeacherAssignedToCourse(
  courseId: string,
  userId: string
): Promise<boolean> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: {
      teacherId: true,
      coTeachers: {
        where: { teacherId: userId },
        select: { id: true },
      },
    },
  });
  if (!course) return false;
  if (course.teacherId === userId) return true;
  return course.coTeachers.length > 0;
}

/**
 * Returns all unique teacher IDs (primary + co-teachers) assigned to a course.
 */
export async function getCourseTeacherIds(courseId: string): Promise<string[]> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: {
      teacherId: true,
      coTeachers: { select: { teacherId: true } },
    },
  });
  if (!course) return [];
  const ids = new Set<string>([course.teacherId]);
  for (const ct of course.coTeachers) {
    ids.add(ct.teacherId);
  }
  return Array.from(ids);
}

/**
 * Returns all course IDs where the given teacher is primary OR co-teacher.
 */
export async function getTeacherCourseIds(userId: string): Promise<string[]> {
  const [primary, co] = await Promise.all([
    prisma.course.findMany({
      where: { teacherId: userId },
      select: { id: true },
    }),
    prisma.courseTeacher.findMany({
      where: { teacherId: userId },
      select: { courseId: true },
    }),
  ]);
  const ids = new Set<string>();
  for (const c of primary) ids.add(c.id);
  for (const c of co) ids.add(c.courseId);
  return Array.from(ids);
}
