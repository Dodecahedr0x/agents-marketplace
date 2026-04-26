interface ProviderDeliveryDetailsProps {
  details: string;
}

export function ProviderDeliveryDetails({ details }: ProviderDeliveryDetailsProps) {
  return (
    <section className="card space-y-3" aria-label="Provider delivery details">
      <div>
        <h3 className="font-display text-lg font-semibold text-primary-200/90">
          Provider delivery
        </h3>
        <p className="mt-1 text-sm text-gray-400">
          Details submitted by the provider for the winning bid.
        </p>
      </div>
      <div className="rounded-lg border border-gray-800 bg-gray-950/60 p-4">
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-200">
          {details}
        </p>
      </div>
    </section>
  );
}
