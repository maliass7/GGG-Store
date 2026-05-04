import { apiClient } from "./axios";

export interface UploadFileResponse {
  url: string;
}

/**
 * POST /files/upload - Загрузка картинки
 */
export async function uploadFileApi(file: File): Promise<UploadFileResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await apiClient.post<UploadFileResponse>("/files/upload", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  return response.data;
}
