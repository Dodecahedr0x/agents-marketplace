type TransactionErrorMessageProps = {
  message: string;
  className?: string;
};

export function TransactionErrorMessage({
  message,
  className = "text-red-400 text-sm break-words",
}: TransactionErrorMessageProps) {
  return (
    <p className={className} role="alert">
      {message}
    </p>
  );
}
