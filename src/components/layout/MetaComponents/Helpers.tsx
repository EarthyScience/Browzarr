import { Badge } from '@/components/ui';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useIsMobile } from '@/hooks';

export function renderAttributes(
  data: Record<string, any> = {},
  defaultAttributes: string[] = []
): React.ReactNode {
  const keys = Object.keys(data);
  if (keys.length === 0) return [];
  // Order default attributes first
  const orderedKeys = [
    ...defaultAttributes.filter((key) => key in data),
    ...Object.keys(data).filter((key) => !defaultAttributes.includes(key)),
  ];

  return orderedKeys.map((key) => {
    const value = data[key];
    const isDefault = defaultAttributes.includes(key);
    return (
      <div key={key}>
        <div
          className={`font-mono ${
            isDefault ? 'font-semibold' : 'text-[var(--muted-foreground)]'
          }`}
        >
          {key}:
        </div>
        <div className="font-mono whitespace-pre-wrap break-words md:col-start-2 md:row-start-auto pl-4 md:pl-2"
          style={{ overflowWrap: 'anywhere' }}
        >
          {typeof value === 'object'
            ? JSON.stringify(value, (_key, val) =>
              typeof val === 'bigint' ? parseInt(val.toString()) : val)
            : String(value)
            }
        </div>
      </div>
    );
  });
}

export const defaultAttributes = [
    "long_name",
    "description",
    "units",
    "_ARRAY_DIMENSIONS"
]

export const AttributesBadge = ({ metadata }: { metadata?: Record<string, any> }) => {
	const isMobile = useIsMobile();
	if (!metadata) return null;
	const badge = <Badge variant="default" className="block">Attributes</Badge>;
	return isMobile ? (
		<Dialog>
			<DialogTrigger className="cursor-pointer" asChild>{badge}</DialogTrigger>
			<DialogContent className="metadata-dialog">
				<DialogHeader>
					<DialogTitle>Attributes</DialogTitle>
					<DialogDescription className="sr-only">Metadata Information for variable</DialogDescription>
				</DialogHeader>
				<div className="max-h-[60vh] text-[12px] overflow-y-auto break-words p-0">
					<div className="grid grid-cols-1 md:grid-cols-[max-content_1fr] gap-x-1 gap-y-[6px]">
						{renderAttributes(metadata, defaultAttributes)}
					</div>
				</div>
			</DialogContent>
		</Dialog>
	) : (
		<Popover>
			<PopoverTrigger className="cursor-pointer" asChild>{badge}</PopoverTrigger>
			<PopoverContent data-meta-popover className="w-[300px] max-h-[50vh] overflow-y-auto" align="center">
				{renderAttributes(metadata, defaultAttributes)}
			</PopoverContent>
		</Popover>
	);
};
