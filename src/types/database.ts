
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.18'
  }
  "public": {
          Tables: {
            "academic_sessions": {
                  Row: {
                    "created_at": string,"created_by": string | null,"ends_on": string,"id": string,"is_current": boolean,"name": string,"school_id": string,"starts_on": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"ends_on": string,"id"?: string,"is_current"?: boolean,"name": string,"school_id": string,"starts_on": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"ends_on"?: string,"id"?: string,"is_current"?: boolean,"name"?: string,"school_id"?: string,"starts_on"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "academic_sessions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "academic_sessions_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"activity_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"entity_id": string | null,"entity_type": string | null,"id": string,"metadata": NonNullable<Json>,"school_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string | null,"id"?: string,"metadata"?: NonNullable<Json>,"school_id": string,"updated_at"?: string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string | null,"id"?: string,"metadata"?: NonNullable<Json>,"school_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_logs_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"analytics_events": {
                  Row: {
                    "created_at": string,"event": string,"id": string,"path": string | null,"properties": NonNullable<Json>,"school_id": string | null,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event": string,"id"?: string,"path"?: string | null,"properties"?: NonNullable<Json>,"school_id"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"event"?: string,"id"?: string,"path"?: string | null,"properties"?: NonNullable<Json>,"school_id"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "analytics_events_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "analytics_events_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"attendance": {
                  Row: {
                    "created_at": string,"created_by": string | null,"date": string,"id": string,"notes": string | null,"school_id": string,"section_id": string,"status": Database["public"]['Enums']["register_status"],"submitted_at": string | null,"taken_by": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"date": string,"id"?: string,"notes"?: string | null,"school_id": string,"section_id": string,"status"?: Database["public"]['Enums']["register_status"],"submitted_at"?: string | null,"taken_by"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"date"?: string,"id"?: string,"notes"?: string | null,"school_id"?: string,"section_id"?: string,"status"?: Database["public"]['Enums']["register_status"],"submitted_at"?: string | null,"taken_by"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_school_id_section_id_fkey"
      columns: ["school_id","section_id"]
isOneToOne: false
      referencedRelation: "sections"
      referencedColumns: ["school_id","id"]
    },{
      foreignKeyName: "attendance_taken_by_fkey"
      columns: ["taken_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"attendance_records": {
                  Row: {
                    "attendance_id": string,"created_at": string,"id": string,"marked_at": string,"marked_by": string | null,"remarks": string | null,"school_id": string,"section_id": string,"status": Database["public"]['Enums']["attendance_status"],"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attendance_id": string,"created_at"?: string,"id"?: string,"marked_at"?: string,"marked_by"?: string | null,"remarks"?: string | null,"school_id": string,"section_id": string,"status": Database["public"]['Enums']["attendance_status"],"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "attendance_id"?: string,"created_at"?: string,"id"?: string,"marked_at"?: string,"marked_by"?: string | null,"remarks"?: string | null,"school_id"?: string,"section_id"?: string,"status"?: Database["public"]['Enums']["attendance_status"],"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_records_marked_by_fkey"
      columns: ["marked_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_records_school_id_attendance_id_section_id_fkey"
      columns: ["school_id","attendance_id","section_id"]
isOneToOne: false
      referencedRelation: "attendance"
      referencedColumns: ["school_id","id","section_id"]
    },{
      foreignKeyName: "attendance_records_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_records_school_id_student_id_fkey"
      columns: ["school_id","student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["school_id","id"]
    }
                  ]
                },"classes": {
                  Row: {
                    "academic_session_id": string,"created_at": string,"created_by": string | null,"display_order": number,"grade_level": number,"id": string,"name": string,"school_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_session_id": string,"created_at"?: string,"created_by"?: string | null,"display_order"?: number,"grade_level": number,"id"?: string,"name": string,"school_id": string,"updated_at"?: string
                  }
                  Update: {
                    "academic_session_id"?: string,"created_at"?: string,"created_by"?: string | null,"display_order"?: number,"grade_level"?: number,"id"?: string,"name"?: string,"school_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "classes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "classes_school_id_academic_session_id_fkey"
      columns: ["school_id","academic_session_id"]
isOneToOne: false
      referencedRelation: "academic_sessions"
      referencedColumns: ["school_id","id"]
    },{
      foreignKeyName: "classes_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"feedback": {
                  Row: {
                    "created_at": string,"id": string,"message": string,"page": string | null,"rating": number | null,"school_id": string,"status": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"message": string,"page"?: string | null,"rating"?: number | null,"school_id": string,"status"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"message"?: string,"page"?: string | null,"rating"?: number | null,"school_id"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "feedback_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "feedback_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"message_recipients": {
                  Row: {
                    "created_at": string,"delivered_at": string | null,"destination": string | null,"error": string | null,"id": string,"message_id": string,"parent_id": string | null,"read_at": string | null,"school_id": string,"staff_id": string | null,"status": Database["public"]['Enums']["delivery_status"],"student_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"delivered_at"?: string | null,"destination"?: string | null,"error"?: string | null,"id"?: string,"message_id": string,"parent_id"?: string | null,"read_at"?: string | null,"school_id": string,"staff_id"?: string | null,"status"?: Database["public"]['Enums']["delivery_status"],"student_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"delivered_at"?: string | null,"destination"?: string | null,"error"?: string | null,"id"?: string,"message_id"?: string,"parent_id"?: string | null,"read_at"?: string | null,"school_id"?: string,"staff_id"?: string | null,"status"?: Database["public"]['Enums']["delivery_status"],"student_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "message_recipients_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "message_recipients_school_id_message_id_fkey"
      columns: ["school_id","message_id"]
isOneToOne: false
      referencedRelation: "messages"
      referencedColumns: ["school_id","id"]
    },{
      foreignKeyName: "message_recipients_school_id_parent_id_fkey"
      columns: ["school_id","parent_id"]
isOneToOne: false
      referencedRelation: "parents"
      referencedColumns: ["school_id","id"]
    },{
      foreignKeyName: "message_recipients_school_id_staff_id_fkey"
      columns: ["school_id","staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["school_id","id"]
    },{
      foreignKeyName: "message_recipients_school_id_student_id_fkey"
      columns: ["school_id","student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["school_id","id"]
    }
                  ]
                },"message_templates": {
                  Row: {
                    "body": string,"category": string,"channel": Database["public"]['Enums']["message_channel"],"created_at": string,"created_by": string | null,"id": string,"is_active": boolean,"name": string,"school_id": string,"subject": string | null,"updated_at": string,"variables": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"category"?: string,"channel"?: Database["public"]['Enums']["message_channel"],"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"name": string,"school_id": string,"subject"?: string | null,"updated_at"?: string,"variables"?: (string)[]
                  }
                  Update: {
                    "body"?: string,"category"?: string,"channel"?: Database["public"]['Enums']["message_channel"],"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string,"school_id"?: string,"subject"?: string | null,"updated_at"?: string,"variables"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "message_templates_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "message_templates_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "audience": NonNullable<Json>,"body": string,"channel": Database["public"]['Enums']["message_channel"],"created_at": string,"created_by": string | null,"direction": Database["public"]['Enums']["message_direction"],"id": string,"replied_at": string | null,"scheduled_at": string | null,"school_id": string,"sender_parent_id": string | null,"sent_at": string | null,"status": Database["public"]['Enums']["message_status"],"student_id": string | null,"subject": string | null,"template_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "audience"?: NonNullable<Json>,"body": string,"channel"?: Database["public"]['Enums']["message_channel"],"created_at"?: string,"created_by"?: string | null,"direction"?: Database["public"]['Enums']["message_direction"],"id"?: string,"replied_at"?: string | null,"scheduled_at"?: string | null,"school_id": string,"sender_parent_id"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["message_status"],"student_id"?: string | null,"subject"?: string | null,"template_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "audience"?: NonNullable<Json>,"body"?: string,"channel"?: Database["public"]['Enums']["message_channel"],"created_at"?: string,"created_by"?: string | null,"direction"?: Database["public"]['Enums']["message_direction"],"id"?: string,"replied_at"?: string | null,"scheduled_at"?: string | null,"school_id"?: string,"sender_parent_id"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["message_status"],"student_id"?: string | null,"subject"?: string | null,"template_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_school_id_template_id_fkey"
      columns: ["school_id","template_id"]
isOneToOne: false
      referencedRelation: "message_templates"
      referencedColumns: ["school_id","id"]
    },{
      foreignKeyName: "messages_sender_parent_fk"
      columns: ["school_id","sender_parent_id"]
isOneToOne: false
      referencedRelation: "parents"
      referencedColumns: ["school_id","id"]
    },{
      foreignKeyName: "messages_student_fk"
      columns: ["school_id","student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["school_id","id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string | null,"created_at": string,"id": string,"link": string | null,"read_at": string | null,"school_id": string,"title": string,"type": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"school_id": string,"title": string,"type": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"school_id"?: string,"title"?: string,"type"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"parents": {
                  Row: {
                    "created_at": string,"created_by": string | null,"email": string | null,"full_name": string,"id": string,"occupation": string | null,"phone": string | null,"school_id": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"email"?: string | null,"full_name": string,"id"?: string,"occupation"?: string | null,"phone"?: string | null,"school_id": string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"email"?: string | null,"full_name"?: string,"id"?: string,"occupation"?: string | null,"phone"?: string | null,"school_id"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "parents_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "parents_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "parents_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"school_memberships": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"role": Database["public"]['Enums']["app_role"],"school_id": string,"status": Database["public"]['Enums']["membership_status"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"role": Database["public"]['Enums']["app_role"],"school_id": string,"status"?: Database["public"]['Enums']["membership_status"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"role"?: Database["public"]['Enums']["app_role"],"school_id"?: string,"status"?: Database["public"]['Enums']["membership_status"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "school_memberships_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "school_memberships_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "school_memberships_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"schools": {
                  Row: {
                    "address": string | null,"board": string | null,"city": string | null,"created_at": string,"email": string | null,"id": string,"is_demo": boolean,"logo_path": string | null,"name": string,"phone": string | null,"pincode": string | null,"settings": NonNullable<Json>,"slug": string,"state": string | null,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"board"?: string | null,"city"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"is_demo"?: boolean,"logo_path"?: string | null,"name": string,"phone"?: string | null,"pincode"?: string | null,"settings"?: NonNullable<Json>,"slug": string,"state"?: string | null,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"board"?: string | null,"city"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"is_demo"?: boolean,"logo_path"?: string | null,"name"?: string,"phone"?: string | null,"pincode"?: string | null,"settings"?: NonNullable<Json>,"slug"?: string,"state"?: string | null,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"sections": {
                  Row: {
                    "capacity": number | null,"class_id": string,"class_teacher_id": string | null,"created_at": string,"created_by": string | null,"id": string,"name": string,"room": string | null,"school_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "capacity"?: number | null,"class_id": string,"class_teacher_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"name": string,"room"?: string | null,"school_id": string,"updated_at"?: string
                  }
                  Update: {
                    "capacity"?: number | null,"class_id"?: string,"class_teacher_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"name"?: string,"room"?: string | null,"school_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sections_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sections_school_id_class_id_fkey"
      columns: ["school_id","class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["school_id","id"]
    },{
      foreignKeyName: "sections_school_id_class_teacher_id_fkey"
      columns: ["school_id","class_teacher_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["school_id","id"]
    },{
      foreignKeyName: "sections_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"staff": {
                  Row: {
                    "created_at": string,"created_by": string | null,"designation": string | null,"email": string | null,"employee_code": string,"full_name": string,"id": string,"joined_on": string | null,"phone": string | null,"school_id": string,"staff_type": Database["public"]['Enums']["staff_type"],"status": Database["public"]['Enums']["employment_status"],"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"designation"?: string | null,"email"?: string | null,"employee_code": string,"full_name": string,"id"?: string,"joined_on"?: string | null,"phone"?: string | null,"school_id": string,"staff_type"?: Database["public"]['Enums']["staff_type"],"status"?: Database["public"]['Enums']["employment_status"],"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"designation"?: string | null,"email"?: string | null,"employee_code"?: string,"full_name"?: string,"id"?: string,"joined_on"?: string | null,"phone"?: string | null,"school_id"?: string,"staff_type"?: Database["public"]['Enums']["staff_type"],"status"?: Database["public"]['Enums']["employment_status"],"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_section_assignments": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"school_id": string,"section_id": string,"staff_id": string,"subject": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"school_id": string,"section_id": string,"staff_id": string,"subject"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"school_id"?: string,"section_id"?: string,"staff_id"?: string,"subject"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_section_assignments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_section_assignments_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_section_assignments_school_id_section_id_fkey"
      columns: ["school_id","section_id"]
isOneToOne: false
      referencedRelation: "sections"
      referencedColumns: ["school_id","id"]
    },{
      foreignKeyName: "staff_section_assignments_school_id_staff_id_fkey"
      columns: ["school_id","staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["school_id","id"]
    }
                  ]
                },"student_documents": {
                  Row: {
                    "created_at": string,"created_by": string | null,"document_type": Database["public"]['Enums']["document_type"],"file_path": string | null,"id": string,"notes": string | null,"school_id": string,"status": Database["public"]['Enums']["document_status"],"student_id": string,"updated_at": string,"verified_at": string | null,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"document_type": Database["public"]['Enums']["document_type"],"file_path"?: string | null,"id"?: string,"notes"?: string | null,"school_id": string,"status"?: Database["public"]['Enums']["document_status"],"student_id": string,"updated_at"?: string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"document_type"?: Database["public"]['Enums']["document_type"],"file_path"?: string | null,"id"?: string,"notes"?: string | null,"school_id"?: string,"status"?: Database["public"]['Enums']["document_status"],"student_id"?: string,"updated_at"?: string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_documents_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_documents_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_documents_school_id_student_id_fkey"
      columns: ["school_id","student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["school_id","id"]
    },{
      foreignKeyName: "student_documents_verified_by_fkey"
      columns: ["verified_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"student_import_errors": {
                  Row: {
                    "code": string,"created_at": string,"field": string | null,"id": string,"import_id": string,"message": string,"raw": NonNullable<Json>,"row_number": number,"school_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"field"?: string | null,"id"?: string,"import_id": string,"message": string,"raw"?: NonNullable<Json>,"row_number": number,"school_id": string,"updated_at"?: string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"field"?: string | null,"id"?: string,"import_id"?: string,"message"?: string,"raw"?: NonNullable<Json>,"row_number"?: number,"school_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_import_errors_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_import_errors_school_id_import_id_fkey"
      columns: ["school_id","import_id"]
isOneToOne: false
      referencedRelation: "student_imports"
      referencedColumns: ["school_id","id"]
    }
                  ]
                },"student_imports": {
                  Row: {
                    "created_at": string,"created_by": string | null,"error_count": number,"file_name": string,"file_type": string,"id": string,"imported_count": number,"school_id": string,"skipped_count": number,"status": string,"summary": NonNullable<Json>,"total_rows": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"error_count"?: number,"file_name": string,"file_type": string,"id"?: string,"imported_count"?: number,"school_id": string,"skipped_count"?: number,"status"?: string,"summary"?: NonNullable<Json>,"total_rows"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"error_count"?: number,"file_name"?: string,"file_type"?: string,"id"?: string,"imported_count"?: number,"school_id"?: string,"skipped_count"?: number,"status"?: string,"summary"?: NonNullable<Json>,"total_rows"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_imports_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_imports_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"student_notes": {
                  Row: {
                    "body": string,"created_at": string,"created_by": string | null,"id": string,"school_id": string,"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"school_id": string,"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"school_id"?: string,"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_notes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_notes_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_notes_school_id_student_id_fkey"
      columns: ["school_id","student_id"]
isOneToOne: true
      referencedRelation: "students"
      referencedColumns: ["school_id","id"]
    }
                  ]
                },"student_parents": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"is_primary": boolean,"parent_id": string,"relation": Database["public"]['Enums']["guardian_relation"],"school_id": string,"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_primary"?: boolean,"parent_id": string,"relation": Database["public"]['Enums']["guardian_relation"],"school_id": string,"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_primary"?: boolean,"parent_id"?: string,"relation"?: Database["public"]['Enums']["guardian_relation"],"school_id"?: string,"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_parents_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_parents_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_parents_school_id_parent_id_fkey"
      columns: ["school_id","parent_id"]
isOneToOne: false
      referencedRelation: "parents"
      referencedColumns: ["school_id","id"]
    },{
      foreignKeyName: "student_parents_school_id_student_id_fkey"
      columns: ["school_id","student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["school_id","id"]
    }
                  ]
                },"students": {
                  Row: {
                    "address": string | null,"admission_date": string | null,"admission_no": string,"blood_group": string | null,"city": string | null,"created_at": string,"created_by": string | null,"date_of_birth": string | null,"emergency_contact_name": string | null,"emergency_contact_phone": string | null,"emergency_contact_relation": string | null,"first_name": string,"gender": Database["public"]['Enums']["gender"] | null,"id": string,"last_name": string,"photo_path": string | null,"roll_no": number | null,"school_id": string,"section_id": string | null,"status": Database["public"]['Enums']["student_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"admission_date"?: string | null,"admission_no": string,"blood_group"?: string | null,"city"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_of_birth"?: string | null,"emergency_contact_name"?: string | null,"emergency_contact_phone"?: string | null,"emergency_contact_relation"?: string | null,"first_name": string,"gender"?: Database["public"]['Enums']["gender"] | null,"id"?: string,"last_name"?: string,"photo_path"?: string | null,"roll_no"?: number | null,"school_id": string,"section_id"?: string | null,"status"?: Database["public"]['Enums']["student_status"],"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"admission_date"?: string | null,"admission_no"?: string,"blood_group"?: string | null,"city"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_of_birth"?: string | null,"emergency_contact_name"?: string | null,"emergency_contact_phone"?: string | null,"emergency_contact_relation"?: string | null,"first_name"?: string,"gender"?: Database["public"]['Enums']["gender"] | null,"id"?: string,"last_name"?: string,"photo_path"?: string | null,"roll_no"?: number | null,"school_id"?: string,"section_id"?: string | null,"status"?: Database["public"]['Enums']["student_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "students_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "students_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "students_school_id_section_id_fkey"
      columns: ["school_id","section_id"]
isOneToOne: false
      referencedRelation: "sections"
      referencedColumns: ["school_id","id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "assignee_id": string | null,"completed_at": string | null,"created_at": string,"created_by": string | null,"description": string | null,"due_on": string | null,"id": string,"priority": Database["public"]['Enums']["task_priority"],"related_entity_id": string | null,"related_entity_type": string | null,"school_id": string,"status": Database["public"]['Enums']["task_status"],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignee_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"due_on"?: string | null,"id"?: string,"priority"?: Database["public"]['Enums']["task_priority"],"related_entity_id"?: string | null,"related_entity_type"?: string | null,"school_id": string,"status"?: Database["public"]['Enums']["task_status"],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "assignee_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"due_on"?: string | null,"id"?: string,"priority"?: Database["public"]['Enums']["task_priority"],"related_entity_id"?: string | null,"related_entity_type"?: string | null,"school_id"?: string,"status"?: Database["public"]['Enums']["task_status"],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_assignee_id_fkey"
      columns: ["assignee_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"users": {
                  Row: {
                    "avatar_path": string | null,"created_at": string,"email": string | null,"full_name": string,"id": string,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string,"id": string,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "avatar_path"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string,"id"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "attendance_report":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "absent": number,"admission_no": string,"full_name": string,"late": number,"marked": number,"on_leave": number,"present": number,"section_id": string,"student_id": string
            }[]
                           },
"dashboard_summary":
{ Args: { "p_date": string,"p_low_rate": number,"p_streak_threshold": number }; Returns: Json
                           },
"global_search":
{ Args: { "p_limit"?: number,"p_q": string }; Returns: {
              "id": string,"kind": string,"rank": number,"subtitle": string,"title": string
            }[]
                           },
"import_students":
{ Args: { "p_errors": Json,"p_file_name": string,"p_file_type": string,"p_rows": Json,"p_total_rows": number }; Returns: Json
                           },
"reply_to_message":
{ Args: { "p_body": string,"p_message": string }; Returns: string
                           },
"section_overview":
{ Args: { "p_date": string }; Returns: {
              "absent": number,"attendance_rate": number,"class_id": string,"class_name": string,"class_order": number,"class_teacher_id": string,"class_teacher_name": string,"grade_level": number,"late": number,"marked": number,"on_leave": number,"present": number,"room": string,"section_id": string,"section_name": string,"student_count": number,"submitted": boolean
            }[]
                           },
"send_message":
{ Args: { "p_audience": string,"p_body": string,"p_subject": string,"p_target": string }; Returns: number
                           },
"send_parent_message":
{ Args: { "p_body": string,"p_student": string }; Returns: string
                           },
"student_directory":
{ Args: { "p_today": string }; Returns: {
              "absence_streak": number,"absent_days": number,"admission_no": string,"attendance_rate": number,"class_id": string,"class_name": string,"class_order": number,"docs_missing": number,"first_name": string,"full_name": string,"gender": Database["public"]['Enums']["gender"],"grade_level": number,"id": string,"last_name": string,"marked_days": number,"parent_name": string,"parent_phone": string,"photo_path": string,"profile_missing_count": number,"roll_no": number,"search_text": string,"section_id": string,"section_name": string,"status": Database["public"]['Enums']["student_status"],"today_status": Database["public"]['Enums']["attendance_status"]
            }[]
                           },
"student_metrics":
{ Args: { "p_days"?: number,"p_today": string }; Returns: {
              "absence_streak": number,"absent_days": number,"attendance_rate": number,"docs_missing": number,"docs_pending": number,"has_address": boolean,"has_blood_group": boolean,"has_dob": boolean,"has_emergency_contact": boolean,"has_gender": boolean,"has_parent": boolean,"has_parent_email": boolean,"has_parent_phone": boolean,"has_photo": boolean,"late_days": number,"leave_days": number,"marked_days": number,"present_days": number,"profile_missing_count": number,"student_id": string,"today_status": Database["public"]['Enums']["attendance_status"]
            }[]
                           }
          }
          Enums: {
            "app_role": "principal"|"admin"|"teacher"|"parent","attendance_status": "present"|"absent"|"late"|"leave","delivery_status": "pending"|"sent"|"delivered"|"read"|"failed","document_status": "missing"|"submitted"|"verified"|"rejected","document_type": "birth_certificate"|"aadhaar_card"|"transfer_certificate"|"report_card"|"address_proof"|"medical_certificate"|"passport_photo","employment_status": "active"|"on_leave"|"exited","gender": "male"|"female"|"other","guardian_relation": "father"|"mother"|"guardian"|"other","membership_status": "active"|"invited"|"suspended","message_channel": "in_app"|"sms"|"whatsapp"|"email","message_direction": "outbound"|"inbound","message_status": "draft"|"scheduled"|"sending"|"sent"|"failed","register_status": "draft"|"submitted","staff_type": "teaching"|"non_teaching"|"administrative","student_status": "active"|"inactive"|"transferred"|"alumni","task_priority": "low"|"medium"|"high"|"urgent","task_status": "todo"|"in_progress"|"done"|"cancelled"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "app_role": ["principal", "admin", "teacher", "parent"],"attendance_status": ["present", "absent", "late", "leave"],"delivery_status": ["pending", "sent", "delivered", "read", "failed"],"document_status": ["missing", "submitted", "verified", "rejected"],"document_type": ["birth_certificate", "aadhaar_card", "transfer_certificate", "report_card", "address_proof", "medical_certificate", "passport_photo"],"employment_status": ["active", "on_leave", "exited"],"gender": ["male", "female", "other"],"guardian_relation": ["father", "mother", "guardian", "other"],"membership_status": ["active", "invited", "suspended"],"message_channel": ["in_app", "sms", "whatsapp", "email"],"message_direction": ["outbound", "inbound"],"message_status": ["draft", "scheduled", "sending", "sent", "failed"],"register_status": ["draft", "submitted"],"staff_type": ["teaching", "non_teaching", "administrative"],"student_status": ["active", "inactive", "transferred", "alumni"],"task_priority": ["low", "medium", "high", "urgent"],"task_status": ["todo", "in_progress", "done", "cancelled"]
          }
        }
} as const
