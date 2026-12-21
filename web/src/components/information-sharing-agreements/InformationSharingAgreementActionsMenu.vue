<template>
  <InformationSharingAgreementDraftActionsMenu
    v-if="informationSharingAgreementStatus === InformationSharingAgreementStatuses.DRAFT"
    :information-sharing-agreement-id="informationSharingAgreementId"
  />
  <InformationSharingAgreementSignedActionsMenu
    v-else-if="informationSharingAgreementStatus === InformationSharingAgreementStatuses.SIGNED"
    :information-sharing-agreement-id="informationSharingAgreementId"
  />
  <BaseActionsMenuBtnGroup
    v-else-if="informationSharingAgreementStatus === InformationSharingAgreementStatuses.EXPIRED"
    primary-button-text="Expired"
    :primary-button-props="{
      disabled: true,
      prependIcon: 'mdi-calendar-remove',
      title:
        'This agreement has expired. Its Traditional Knowledge has been removed from the Vault; the agreement remains on file.',
    }"
    :open-menu-button-props="{
      disabled: true,
    }"
  />
  <!--
    TODO: once we have a way to "close" an agreement, add a close actions menu.
    <InformationSharingAgreementClosedActionsMenu
      v-else-if="informationSharingAgreementStatus === InformationSharingAgreementStatuses.CLOSED"
      :information-sharing-agreement-id="informationSharingAgreementId"
    />
  -->
  <BaseActionsMenuBtnGroup
    v-else
    primary-button-text="Error"
    color="error"
    :primary-button-props="{
      prependIcon: 'mdi-alert-circle',
      title: 'This agreement has an unrecognized status and cannot be acted upon.',
    }"
    :open-menu-button-props="{
      disabled: true,
    }"
  />
</template>

<script setup lang="ts">
import { InformationSharingAgreementStatuses } from "@/use/use-information-sharing-agreement"

import BaseActionsMenuBtnGroup from "@/components/common/BaseActionsMenuBtnGroup.vue"

import InformationSharingAgreementDraftActionsMenu from "@/components/information-sharing-agreements/draft/InformationSharingAgreementDraftActionsMenu.vue"
import InformationSharingAgreementSignedActionsMenu from "@/components/information-sharing-agreements/signed/InformationSharingAgreementSignedActionsMenu.vue"

defineProps<{
  informationSharingAgreementId: number
  informationSharingAgreementStatus: InformationSharingAgreementStatuses
}>()
</script>

<style scoped></style>
