type ApiResponseParams<TData> = {
  success?: boolean;
  message: string;
  data?: TData;
};

export const apiResponse = <TData>({
  success = true,
  message,
  data,
}: ApiResponseParams<TData>) => ({
  success,
  message,
  data,
});
