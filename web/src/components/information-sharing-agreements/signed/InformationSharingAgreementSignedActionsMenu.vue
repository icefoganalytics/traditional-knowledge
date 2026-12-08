<template>
  <BaseActionsMenuBtnGroup
    v-bind="primaryButtonAttributes"
    :loading="isLoading"
    :open-menu-button-props="{ disabled: !hasMenuItems }"
  >
    <template
      v-if="
        !isLoading &&
        !isNil(informationSharingAgreement) &&
        !hasKnowledgeItems &&
        canCreateKnowledgeItem
      "
      #dialogs
    >
      <InformationSharingAgreementKnowledgeItemCreateDialog
        ref="informationSharingAgreementKnowledgeItemCreateDialogRef"
        :information-sharing-agreement="informationSharingAgreement"
        @created="goToInformationSharingAgreementsPage"
      />
    </template>
    <v-list-item
      v-if="!isDownloadPrimaryAction"
      :loading="isDownloadingSignedConfidentialityAcknowledgement"
      @click="downloadSignedConfidentialityAcknowledgement"
    >
      <v-list-item-title>Signed Information Sharing Agreement</v-list-item-title>
      <template #prepend>
        <v-icon
          size="small"
          color="primary"
          icon="mdi-download"
        />
      </template>
      <v-tooltip
        activator="parent"
        text="Download the signed information sharing agreement document."
      />
    </v-list-item>
    <v-list-item
      v-if="hasSignedConfidentialityReceipt"
      :loading="isDownloadingSignedConfidentialityReceipt"
      @click="downloadSignedConfidentialityReceipt"
    >
      <v-list-item-title>Signed Confidentiality Receipt</v-list-item-title>
      <template #prepend>
        <v-icon
          size="small"
          color="primary"
          icon="mdi-download"
        />
      </template>
      <v-tooltip
        activator="parent"
        text="Download the signed confidentiality receipt document."
      />
    </v-list-item>
    <v-list-item
      v-if="!isLoading && canRevertToDraft"
      class="cursor-pointer"
    >
      <v-list-item-title>Revert to Draft</v-list-item-title>
      <template #prepend>
        <v-icon
          size="small"
          color="warning"
          icon="mdi-pencil-outline"
        />
      </template>
      <v-tooltip
        activator="parent"
        text="Revert this agreement back to draft state for further editing."
      />
      <InformationSharingAgreementRevertToDraftDialog
        :information-sharing-agreement-id="informationSharingAgreementId"
        activator="parent"
        @success="emit('updated', informationSharingAgreementId)"
      />
    </v-list-item>
  </BaseActionsMenuBtnGroup>
</template>

<script setup lang="ts">
import { computed, toRefs, useTemplateRef } from "vue"
import { useRouter } from "vue-router"
import { isNil } from "lodash"

import Api from "@/api"
import useAuthenticatedDownload from "@/use/utils/use-authenticated-download"
import useInformationSharingAgreement from "@/use/use-information-sharing-agreement"
import useInformationSharingAgreementKnowledgeItems from "@/use/use-information-sharing-agreement-knowledge-items"
import useCurrentUser from "@/use/use-current-user"

import BaseActionsMenuBtnGroup from "@/components/common/BaseActionsMenuBtnGroup.vue"
import InformationSharingAgreementKnowledgeItemCreateDialog from "@/components/information-sharing-agreements/knowledge-items/InformationSharingAgreementKnowledgeItemCreateDialog.vue"
import InformationSharingAgreementRevertToDraftDialog from "@/components/information-sharing-agreements/InformationSharingAgreementRevertToDraftDialog.vue"

const props = defineProps<{
  informationSharingAgreementId: number
}>()

const emit = defineEmits<{
  updated: [informationSharingAgreementId: number]
}>()

const router = useRouter()
const { informationSharingAgreementId } = toRefs(props)

const { informationSharingAgreement, isLoading: isLoadingInformationSharingAgreement } =
  useInformationSharingAgreement(informationSharingAgreementId)

const { currentUser, isSystemAdmin, isGroupAdminFor } = useCurrentUser<true>()
// Mirrors RevertToDraftPolicy#create.
const canRevertToDraft = computed(
  () =>
    isSystemAdmin.value === true ||
    informationSharingAgreement.value?.creatorId === currentUser.value.id
)
// Mirrors InformationSharingAgreementKnowledgeItemPolicy#create.
const canCreateKnowledgeItem = computed(() => {
  const internalGroupId = informationSharingAgreement.value?.internalGroupId
  if (isNil(internalGroupId)) return false

  return isGroupAdminFor(internalGroupId)
})

const hasSignedConfidentialityReceipt = computed(() => {
  if (isNil(informationSharingAgreement.value)) {
    return false
  }

  const { signedConfidentialityReceipt } = informationSharingAgreement.value
  return !isNil(signedConfidentialityReceipt)
})

const informationSharingAgreementKnowledgeItemsQuery = computed(() => ({
  where: {
    informationSharingAgreementId: props.informationSharingAgreementId,
  },
  perPage: 1,
}))
const { informationSharingAgreementKnowledgeItems, isLoading: isLoadingKnowledgeItems } =
  useInformationSharingAgreementKnowledgeItems(informationSharingAgreementKnowledgeItemsQuery)
const isLoading = computed(
  () => isLoadingInformationSharingAgreement.value || isLoadingKnowledgeItems.value
)
const knowledgeItem = computed(() => informationSharingAgreementKnowledgeItems.value.at(0))
const hasKnowledgeItems = computed(() => !isNil(knowledgeItem.value))
const informationSharingAgreementKnowledgeItemCreateDialogRef = useTemplateRef(
  "informationSharingAgreementKnowledgeItemCreateDialogRef"
)

function openCreateKnowledgeItemDialog() {
  informationSharingAgreementKnowledgeItemCreateDialogRef.value?.open()
}

// Someone who can neither view nor create a Knowledge Item gets the signed agreement as
// the main action instead of a disabled button.
const isDownloadPrimaryAction = computed(
  () => !hasKnowledgeItems.value && !canCreateKnowledgeItem.value
)
const hasMenuItems = computed(
  () =>
    !isDownloadPrimaryAction.value ||
    hasSignedConfidentialityReceipt.value ||
    canRevertToDraft.value
)

const primaryButtonAttributes = computed(() => {
  if (!isNil(knowledgeItem.value)) {
    return {
      primaryButtonText: "View Knowledge Item",
      primaryButtonTo: {
        name: "information-sharing-agreements/InformationSharingAgreementKnowledgeItemPage",
        params: {
          informationSharingAgreementId: props.informationSharingAgreementId,
          informationSharingAgreementKnowledgeItemId: knowledgeItem.value.id,
        },
      },
    }
  }

  if (isDownloadPrimaryAction.value) {
    return {
      primaryButtonText: "Download Signed Agreement",
      primaryButtonProps: {
        loading: isDownloadingSignedConfidentialityAcknowledgement.value,
        onClick: () => downloadSignedConfidentialityAcknowledgement(),
      },
    }
  }

  return {
    primaryButtonText: "Create Knowledge Item",
    primaryButtonProps: {
      onClick: () => openCreateKnowledgeItemDialog(),
    },
  }
})

const generateSignedConfidentialityAcknowledgementUrl = computed(() =>
  Api.Downloads.InformationSharingAgreements.signedConfidentialityAcknowledgementApi.downloadPath(
    props.informationSharingAgreementId
  )
)
const {
  submit: downloadSignedConfidentialityAcknowledgement,
  isLoading: isDownloadingSignedConfidentialityAcknowledgement,
} = useAuthenticatedDownload(generateSignedConfidentialityAcknowledgementUrl)

const generateSignedConfidentialityReceiptUrl = computed(() =>
  Api.Downloads.InformationSharingAgreements.signedConfidentialityReceiptApi.downloadPath(
    props.informationSharingAgreementId
  )
)
const {
  submit: downloadSignedConfidentialityReceipt,
  isLoading: isDownloadingSignedConfidentialityReceipt,
} = useAuthenticatedDownload(generateSignedConfidentialityReceiptUrl)

async function goToInformationSharingAgreementsPage() {
  await router.push({ name: "InformationSharingAgreementsPage" })
}
</script>

<style scoped></style>
