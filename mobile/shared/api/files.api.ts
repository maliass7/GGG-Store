// ─── Загрузка файлов (mobile-вариант) ─────────────────────────────────────────
// На RN мы передаём в FormData объект { uri, name, type } — это особенность
// react-native fetch/XMLHttpRequest. Web использовал File-объект — здесь этого
// типа нет, поэтому используем интерфейс LocalFile с uri.

import { apiClient } from "./axios";

export interface UploadFileResponse {
  url: string;
}

export interface LocalFile {
  uri: string;
  name: string;
  type: string;
}

/** POST /files/upload — загрузка изображения с устройства */
export async function uploadFileApi(file: LocalFile): Promise<UploadFileResponse> {
  const formData = new FormData();
  // RN-специфика: нужно передать объект как `any`, иначе TS ругается
  formData.append("file", file as any);

  const response = await apiClient.post<UploadFileResponse>(
    "/files/upload",
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    },
  );

  return response.data;
}
