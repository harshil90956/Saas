import { Loader2 } from "lucide-react";

const LoaderCentered = ({ message = "Loading..." }) => {
  return (
    <div className="w-full flex items-center justify-center py-16">
      <div className="flex flex-col items-center gap-3 text-muted-foreground">
        <Loader2 className="w-6 h-6 animate-spin" />
        <p className="text-sm font-medium">{message}</p>
      </div>
    </div>
  );
};

export default LoaderCentered;
