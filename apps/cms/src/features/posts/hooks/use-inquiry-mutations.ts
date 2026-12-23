import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  deleteInquiry,
  deleteInquiries,
  submitInquiryReply,
} from '@/features/posts/api/inquiries/admin-inquiries-service'
import {
  applyDeletedInquiryToLists,
  invalidateInquiryLists,
  refreshInquiriesAfterFailure,
  removeInquiryDetailQueries,
} from '@/features/posts/lib/inquiry-query-cache'

export function useInquiryMutations() {
  const queryClient = useQueryClient()

  const replyMutation = useMutation({
    mutationFn: ({ inquiryId, content }: { inquiryId: string; content: string }) =>
      submitInquiryReply(inquiryId, content),
    onSuccess: async (_data, { inquiryId }) => {
      await invalidateInquiryLists(queryClient)
      removeInquiryDetailQueries(queryClient, inquiryId)
    },
    onError: (_error, { inquiryId }) => {
      void refreshInquiriesAfterFailure(queryClient, inquiryId)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteInquiry,
    onSuccess: (_data, id) => {
      removeInquiryDetailQueries(queryClient, id)
      applyDeletedInquiryToLists(queryClient, id)
    },
    onError: (_error, id) => {
      void refreshInquiriesAfterFailure(queryClient, id)
    },
  })

  const bulkDeleteMutation = useMutation({
    mutationFn: deleteInquiries,
    onSuccess: (_data, ids) => {
      for (const id of ids) {
        removeInquiryDetailQueries(queryClient, id)
        applyDeletedInquiryToLists(queryClient, id)
      }
    },
    onError: () => {
      void refreshInquiriesAfterFailure(queryClient)
    },
  })

  return { replyMutation, deleteMutation, bulkDeleteMutation }
}
