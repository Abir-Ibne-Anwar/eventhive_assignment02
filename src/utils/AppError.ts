export class AppError extends Error {
    constructor(
        public statusCode: number,
        message: string,
        public errors?: {field: string; message: string}[] | undefined,
    ) {
        super(message);
    }
}
export default AppError;