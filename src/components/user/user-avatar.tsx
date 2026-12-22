import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { initialsOf } from '@/features/profile/profile'
import { cn } from '@/lib/utils'

/** A person's photo, or their initials on a warm velvet chip when there's no photo. */
export function UserAvatar({
	name,
	photo,
	size = 'default',
	className,
}: {
	name: string
	photo?: string | null
	size?: 'sm' | 'default' | 'lg'
	className?: string
}) {
	return (
		<Avatar size={size} className={className}>
			{photo ? <AvatarImage src={photo} alt="" referrerPolicy="no-referrer" /> : null}
			<AvatarFallback
				className={cn('bg-velvet font-semibold text-primary-foreground', size === 'sm' ? 'text-[10px]' : 'text-xs')}
			>
				{initialsOf(name)}
			</AvatarFallback>
		</Avatar>
	)
}
