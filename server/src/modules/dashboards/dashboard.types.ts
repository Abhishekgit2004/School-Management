export type DashboardKind='head_office'|'principal'|'teacher'|'parent'|'staff';
export interface DashboardMetric{key:string;label:string;value:number|string;unit?:string;severity?:'neutral'|'success'|'warning'|'critical';href?:string;}
export interface DashboardSection{key:string;title:string;items:unknown[];}
export interface DashboardPayload{kind:DashboardKind;generatedAt:string;metrics:DashboardMetric[];sections:DashboardSection[];context:Record<string,string|null>;}
