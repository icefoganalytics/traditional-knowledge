import { type Policy } from "@/api/base-api"
import http from "@/api/http-client"

export type KnowledgeItemFile = {
  id: number
  knowledgeItemId: number | null
  bucket: string | null
  originalKey: string | null
  originalFileName: string | null
  originalMimeType: string
  originalFileSize: number
  pdfKey: string | null
  pdfFileName: string | null
  pdfMimeType: string | null
  pdfFileSize: number | null
  comment: string | null
  createdAt: Date | null
  updatedAt: Date | null
}

export const knowledgeItemFilesApi = {
  /** Any ISA Group member may list attachments; the Knowledge Item itself is admin-only. */
  async list(knowledgeItemId: number): Promise<{
    knowledgeItemFiles: KnowledgeItemFile[]
    policy: Policy
  }> {
    const { data } = await http.get(`/api/knowledge-items/${knowledgeItemId}/files`)
    return data
  },
}

export default knowledgeItemFilesApi
