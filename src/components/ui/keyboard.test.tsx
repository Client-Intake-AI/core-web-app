import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogTitle,
	AlertDialogTrigger,
} from './alert-dialog';
import { Button } from './button';
import { Checkbox } from './checkbox';
import { Input } from './input';
import { Label } from './label';
import { RadioGroup, RadioGroupItem } from './radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';
import { Textarea } from './textarea';

// The class every interactive component carries for its keyboard focus ring.
const FOCUS_RING = /focus-visible:ring/;

describe('form controls', () => {
	it('are reached in order with Tab and each shows a focus ring', async () => {
		const user = userEvent.setup();
		render(
			<form>
				<Label htmlFor="name">Name</Label>
				<Input id="name" />
				<Label htmlFor="date">Date</Label>
				<Input id="date" type="date" />
				<Label htmlFor="file">File</Label>
				<Input id="file" type="file" />
				<Label htmlFor="details">Details</Label>
				<Textarea id="details" />
				<Checkbox aria-label="Agree" />
				<RadioGroup aria-label="Choice">
					<RadioGroupItem value="a" aria-label="A" />
					<RadioGroupItem value="b" aria-label="B" />
				</RadioGroup>
				<Button type="button">Continue</Button>
			</form>,
		);
		const order = [
			screen.getByLabelText('Name'),
			screen.getByLabelText('Date'),
			screen.getByLabelText('File'),
			screen.getByLabelText('Details'),
			screen.getByRole('checkbox', { name: 'Agree' }),
			screen.getByRole('radio', { name: 'A' }),
			screen.getByRole('button', { name: 'Continue' }),
		];

		for (const element of order) {
			await user.tab();
			expect(element).toHaveFocus();
			expect(element.className).toMatch(FOCUS_RING);
		}
	});

	it('toggles a checkbox with Space', async () => {
		const user = userEvent.setup();
		render(<Checkbox aria-label="Agree" />);

		await user.tab();
		await user.keyboard(' ');

		expect(screen.getByRole('checkbox', { name: 'Agree' })).toBeChecked();
	});

	it('moves between radio options with the arrow keys', async () => {
		const user = userEvent.setup();
		render(
			<RadioGroup aria-label="Choice" defaultValue="a">
				<RadioGroupItem value="a" aria-label="A" />
				<RadioGroupItem value="b" aria-label="B" />
			</RadioGroup>,
		);

		await user.tab();
		await user.keyboard('{ArrowDown}');

		expect(screen.getByRole('radio', { name: 'B' })).toHaveFocus();
		expect(screen.getByRole('radio', { name: 'B' })).toBeChecked();
	});

	it('opens a select and picks an option with the keyboard', async () => {
		const user = userEvent.setup();
		const onValueChange = vi.fn();
		render(
			<Select onValueChange={onValueChange}>
				<SelectTrigger aria-label="Matter type" className="w-48">
					<SelectValue placeholder="Choose" />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="pi_motor_vehicle">Motor vehicle</SelectItem>
					<SelectItem value="pi_slip_and_fall">Slip and fall</SelectItem>
				</SelectContent>
			</Select>,
		);
		const trigger = screen.getByRole('combobox', { name: 'Matter type' });

		await user.tab();
		expect(trigger).toHaveFocus();
		expect(trigger.className).toMatch(FOCUS_RING);
		await user.keyboard('{Enter}');
		await screen.findByRole('option', { name: 'Slip and fall' });
		await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');

		expect(onValueChange).toHaveBeenLastCalledWith('pi_slip_and_fall', expect.anything());
	});
});

describe('confirm dialog', () => {
	it('opens from the keyboard, traps focus inside, and returns it on Escape', async () => {
		const user = userEvent.setup();
		render(
			<AlertDialog>
				<AlertDialogTrigger render={<Button />}>Decline</AlertDialogTrigger>
				<AlertDialogContent>
					<AlertDialogTitle>Decline this matter?</AlertDialogTitle>
					<AlertDialogDescription>This can&apos;t be undone.</AlertDialogDescription>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction>Decline</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>,
		);
		const trigger = screen.getByRole('button', { name: 'Decline' });

		await user.tab();
		await user.keyboard('{Enter}');
		const dialog = await screen.findByRole('alertdialog', { name: 'Decline this matter?' });
		await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));

		await user.keyboard('{Escape}');

		await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
		expect(trigger).toHaveFocus();
	});
});
