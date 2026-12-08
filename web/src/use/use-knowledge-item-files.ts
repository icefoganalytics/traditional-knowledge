import { type Ref, reactive, toRefs, unref, watch } from "vue"
import { isNil } from "lodash"

import { type Policy } from "@/api/base-api"
import knowledgeItemFilesApi, { type KnowledgeItemFile } from "@/api/knowledge-item-files-api"

export { type KnowledgeItemFile }

export function useKnowledgeItemFiles(knowledgeItemId: Ref<number | null | undefined>) {
  const state = reactive<{
    knowledgeItemFiles: KnowledgeItemFile[]
    policy: Policy | null
    isLoading: boolean
    isErrored: boolean
  }>({
    knowledgeItemFiles: [],
    policy: null,
    isLoading: false,
    isErrored: false,
  })

  async function fetch(): Promise<KnowledgeItemFile[]> {
    const staticKnowledgeItemId = unref(knowledgeItemId)
    if (isNil(staticKnowledgeItemId)) {
      throw new Error("knowledgeItemId is required")
    }

    state.isLoading = true
    try {
      const { knowledgeItemFiles, policy } = await knowledgeItemFilesApi.list(staticKnowledgeItemId)
      state.isErrored = false
      state.knowledgeItemFiles = knowledgeItemFiles
      state.policy = policy
      return knowledgeItemFiles
    } catch (error) {
      console.error(`Failed to fetch knowledge item files: ${error}`, { error })
      state.isErrored = true
      throw error
    } finally {
      state.isLoading = false
    }
  }

  watch(
    () => unref(knowledgeItemId),
    async (newKnowledgeItemId) => {
      if (isNil(newKnowledgeItemId)) return

      await fetch()
    },
    { immediate: true }
  )

  return {
    ...toRefs(state),
    fetch,
    refresh: fetch,
  }
}

export default useKnowledgeItemFiles
