import { fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NameOffsetX, NameOffsetY, StationType } from '../../../constants/stations';
import { render } from '../../../test-utils';
import { GuangdongIntercityRailwayStationAttributes } from './guangdong-intercity-railway';
import stations from './stations';

const guangdongIntercityRailwayStation = stations[StationType.GuangdongIntercityRailway];
const Station = guangdongIntercityRailwayStation.component;
type StationColor = GuangdongIntercityRailwayStationAttributes['color'];

const makeDOMRect = (width: number): DOMRect =>
    ({
        x: 0,
        y: 0,
        width,
        height: 10,
        top: 0,
        right: width,
        bottom: 10,
        left: 0,
        toJSON: () => ({}),
    }) as DOMRect;

const getSecondaryNameGroup = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('g[transform]')).find(g => g.textContent?.includes('广州南'));

const getStationCircles = (container: HTMLElement) =>
    Array.from(
        container.querySelector('#stn_core_stn_test')!.parentElement!.querySelectorAll(':scope > circle:not(.removeMe)')
    );

const renderStation = (attrs: Partial<GuangdongIntercityRailwayStationAttributes> = {}) =>
    render(
        <svg>
            <Station
                id="stn_test"
                x={0}
                y={0}
                attrs={{
                    [StationType.GuangdongIntercityRailway]: {
                        ...structuredClone(guangdongIntercityRailwayStation.defaultAttrs),
                        names: ['番禺', 'Panyu'],
                        secondaryNames: ['广州南', 'Guangzhounan'],
                        ...attrs,
                    },
                }}
                handlePointerDown={vi.fn()}
                handlePointerMove={vi.fn()}
                handlePointerUp={vi.fn()}
            />
        </svg>
    );

describe('GuangdongIntercityRailwayStation', () => {
    let originalGetBBox: unknown;

    beforeEach(() => {
        originalGetBBox = (SVGElement.prototype as { getBBox?: unknown }).getBBox;
        Object.defineProperty(SVGElement.prototype, 'getBBox', {
            configurable: true,
            value: vi.fn(function (this: SVGElement) {
                const text = this.textContent?.replace(/\s/g, '') ?? '';
                if (text.includes('广州南')) return makeDOMRect(50);
                if (text.includes('番禺')) return makeDOMRect(40);
                return makeDOMRect(0);
            }),
        });
    });

    afterEach(() => {
        if (originalGetBBox) {
            Object.defineProperty(SVGElement.prototype, 'getBBox', { configurable: true, value: originalGetBBox });
        } else {
            delete (SVGElement.prototype as { getBBox?: unknown }).getBBox;
        }
        vi.restoreAllMocks();
    });

    it.each([
        ['right', 'translate(90.33, -16.67)'],
        ['left', 'translate(-90.33, -16.67)'],
        ['middle', 'translate(57, -16.67)'],
    ] satisfies Array<[NameOffsetX, string]>)(
        'places secondary names with %s name offset',
        async (nameOffsetX, transform) => {
            const { container } = renderStation({ nameOffsetX });

            await waitFor(() => expect(getSecondaryNameGroup(container)).toHaveAttribute('transform', transform));
        }
    );

    it('places secondary names from precise name offsets', async () => {
        const { container } = renderStation({
            nameOffsetX: 'right',
            preciseNameOffsets: { x: 20, y: 30, anchor: 'end' },
        });

        await waitFor(() =>
            expect(getSecondaryNameGroup(container)).toHaveAttribute('transform', 'translate(-57, 30)')
        );
    });

    it('omits secondary names when none are set', () => {
        const { container } = renderStation({ secondaryNames: ['', ''] });

        expect(getSecondaryNameGroup(container)).toBeUndefined();
        expect(container.querySelector('#stn_name_stn_test')).toHaveTextContent('番禺');
    });

    it.each([
        ['right', 'top', 'translate(13.33, -16.67)', 'start'],
        ['left', 'top', 'translate(-13.33, -16.67)', 'end'],
        ['middle', 'top', 'translate(0, -16.67)', 'middle'],
        ['right', 'bottom', 'translate(13.33, 18.5)', 'start'],
    ] satisfies Array<[NameOffsetX, NameOffsetY, string, string]>)(
        'positions the station name at the %s/%s preset',
        (nameOffsetX, nameOffsetY, transform, anchor) => {
            const { container } = renderStation({ nameOffsetX, nameOffsetY });
            const name = container.querySelector('#stn_name_stn_test');

            expect(name).toHaveAttribute('transform', transform);
            expect(name).toHaveAttribute('text-anchor', anchor);
        }
    );

    it('defaults to the blue outline without an interchange marker', () => {
        const { container } = renderStation();
        const circles = getStationCircles(container);

        expect(guangdongIntercityRailwayStation.defaultAttrs.color).toBe('blue');
        expect(guangdongIntercityRailwayStation.defaultAttrs.interchange).toBe(false);
        expect(circles).toHaveLength(1);
        expect(circles[0]).toHaveAttribute('r', '5');
        expect(circles[0]).toHaveAttribute('stroke', '#2559a8');
        expect(circles[0]).toHaveAttribute('stroke-width', '1.5');
        expect(circles[0]).toHaveAttribute('fill', 'white');
    });

    it.each([
        ['blue', '#2559a8'],
        ['gray', '#515151'],
    ] satisfies Array<[StationColor, string]>)('outlines the station in %s', (color, stroke) => {
        const { container } = renderStation({ color });
        const circles = getStationCircles(container);

        expect(circles).toHaveLength(1);
        expect(circles[0]).toHaveAttribute('stroke', stroke);
    });

    it.each([
        ['blue', '#2559a8'],
        ['gray', '#515151'],
    ] satisfies Array<[StationColor, string]>)(
        'adds a same-coloured interchange marker for %s stations',
        (color, stroke) => {
            const { container } = renderStation({ color, interchange: true });
            const circles = getStationCircles(container);

            expect(circles).toHaveLength(2);
            expect(circles.every(circle => circle.getAttribute('stroke') === stroke)).toBe(true);
            expect(circles[1]).toHaveAttribute('r', '2.5');
            expect(circles[1]).toHaveAttribute('stroke-width', '1');
            expect(circles[1]).toHaveAttribute('fill', 'white');
        }
    );

    it('updates the station colour from the details panel', () => {
        const AttrsComponent = guangdongIntercityRailwayStation.attrsComponent;
        const attrs = structuredClone(guangdongIntercityRailwayStation.defaultAttrs);
        const handleAttrsUpdate = vi.fn();
        const { container } = render(
            <AttrsComponent id="stn_test" attrs={attrs} handleAttrsUpdate={handleAttrsUpdate} />
        );
        const colorSelect = Array.from(container.querySelectorAll('select')).find(select =>
            Array.from(select.options).some(option => option.value === 'gray')
        )!;

        expect(colorSelect).toHaveValue('blue');
        expect(Array.from(colorSelect.options).map(option => option.value)).toEqual(['blue', 'gray']);

        fireEvent.change(colorSelect, { target: { value: 'gray' } });

        expect(attrs.color).toBe('gray');
        expect(handleAttrsUpdate).toHaveBeenLastCalledWith('stn_test', attrs);
    });
});
