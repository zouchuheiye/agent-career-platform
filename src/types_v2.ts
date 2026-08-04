export type User = { id: number; email: string; display_name: string; project_domain: string }
export type Day = { day: number; title: string; subtitle: string; description: string; duration: string; source: string; deliverable: string; lessons: string[]; steps: string[]; checklist: string[]; prompt_text: string; status: 'locked'|'available'|'completed'; score: number }
export type Progress = { current_day: number; completed: number; evidence_count: number; items: { day:number; status:string; score:number }[] }
export type TimelineItem = { day:number; id:number; score:number; status:string; repo_url:string; implementation:string; test_result:string; created_at:string }
export type Evidence = { id:number; source_day:number; category:string; value:string; status:string; confidence:number; resume_value:string; confirmed:number }
export type Resume = { id:number; version:number; content:{ headline:string; summary:string; project_bullets:{text:string;evidence_ids:number[]}[]; missing_facts:string[]; risk_flags:string[] } }
