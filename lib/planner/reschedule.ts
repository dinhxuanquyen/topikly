import { addDays, isDateKey, parsePlan, type StudyPlan } from "./plan";

/** So sánh cấu hình lịch, cho phép tiến độ/phiên học bù tiếp tục đổi trong lúc mở biểu mẫu. */
export function samePlanSchedule(first: StudyPlan, second: StudyPlan): boolean {
  const identity = (plan: StudyPlan) =>
    JSON.stringify([
      plan.program,
      plan.createdAt,
      plan.startDate,
      plan.examDate,
      plan.targetLevel,
      plan.minutesPerDay,
      [...new Set(plan.weakTypeCodes)].sort(),
    ]);
  return identity(first) === identity(second);
}

/** Chỉ đổi hạn cuối; ngày gốc, mã nhiệm vụ và các dấu hoàn thành không được tạo lại. */
export function reschedulePlan(plan: StudyPlan, examDate: string, today: string): StudyPlan {
  if (!parsePlan(plan, plan.program) || !isDateKey(today))
    throw new Error("Lộ trình hiện tại không hợp lệ. Hãy tải lại trang.");
  if (!isDateKey(examDate) || examDate <= today || examDate <= plan.startDate)
    throw new Error("Chọn ngày thi mới từ ngày mai và sau ngày bắt đầu lộ trình.");
  if (examDate > addDays(plan.startDate, 366))
    throw new Error("Lộ trình hiện tại hỗ trợ tối đa 366 ngày tính từ ngày bắt đầu.");
  return examDate === plan.examDate ? plan : { ...plan, examDate };
}
