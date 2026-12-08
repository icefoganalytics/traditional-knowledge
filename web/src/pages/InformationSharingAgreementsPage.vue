<template>
  <v-card class="border">
    <v-card-text>
      <div class="d-flex flex-wrap ga-4 mb-4">
        <FilterSearchDebouncedTextField
          v-model="search"
          label="Search"
          density="compact"
        />
        <v-btn
          v-if="canCreateInformationSharingAgreements"
          class="text-none"
          color="primary"
          :to="{
            name: 'information-sharing-agreements/InformationSharingAgreementNewPage',
          }"
          style="height: 40px"
        >
          <span class="text-pre-wrap">Create new agreement</span>
        </v-btn>
      </div>

      <InformationSharingAgreementsEditDataTableServer :filters="filters" />
    </v-card-text>
  </v-card>
</template>

<script lang="ts" setup>
import { computed, ref } from "vue"
import { isEmpty, isNil } from "lodash"

import useBreadcrumbs from "@/use/use-breadcrumbs"
import useCurrentUser from "@/use/use-current-user"

import FilterSearchDebouncedTextField from "@/components/common/tables/FilterSearchDebouncedTextField.vue"
import InformationSharingAgreementsEditDataTableServer from "@/components/information-sharing-agreements/InformationSharingAgreementsEditDataTableServer.vue"

const { canCreateInformationSharingAgreements } = useCurrentUser<true>()

const search = ref("")

const filters = computed(() => {
  if (isNil(search.value) || isEmpty(search.value)) return {}

  return {
    search: search.value,
  }
})

useBreadcrumbs("Information Sharing Agreements", [])
</script>
