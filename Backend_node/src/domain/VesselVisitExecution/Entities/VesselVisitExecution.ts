import { AggregateRoot } from '../../../core/domain/AggregateRoot.js';
import { UniqueEntityID } from '../../../core/domain/UniqueEntityID.js';
import { Result } from '../../../core/logic/Result.js';
import { Guard } from '../../../core/logic/Guard.js';
import type {DockID} from "../ValueObjects/DockID.js";
import type {VesselVisitExecutionLog} from "../ValueObjects/VesselVisitExecutionLog.js";
import type { OperationVVE } from "../ValueObjects/OperationVVE.js";

export interface VesselVisitExecutionProps {
    vvnId: string;
    vesselIMO: string; // Vessel identifier as per AC
    arrivalTime: Date;
    userId: string;
    status: string;
    dockId?: DockID;
    log?: VesselVisitExecutionLog;
    operations?: OperationVVE[];
}

export class VesselVisitExecution extends AggregateRoot<VesselVisitExecutionProps> {
    get vvnId(): string {
        return this.props.vvnId;
    }

    get vesselIMO(): string {
        return this.props.vesselIMO;
    }

    get arrivalTime(): Date {
        return this.props.arrivalTime;
    }

    get userId(): string {
        return this.props.userId;
    }

    get status(): string {
        return this.props.status;
    }

    get dockId(): DockID | undefined {
        return this.props.dockId;
    }

    get log(): VesselVisitExecutionLog | undefined {
        return this.props.log;
    }

    get operations(): OperationVVE[] | undefined {
        return this.props.operations;
    }

    private constructor(props: VesselVisitExecutionProps, id?: UniqueEntityID) {
        super(props, id);
    }

    public static create(
        props: {
            vvnId: string;
            vesselIMO: string;
            arrivalTime: Date;
            userId: string;
            status?: string;
            dockId?: DockID;
            log?: VesselVisitExecutionLog;
            operations?: OperationVVE[];
        },
        id?: UniqueEntityID
    ): Result<VesselVisitExecution> {
        const guardedProps = [
            { argument: props.vvnId, argumentName: 'vvnId' },
            { argument: props.vesselIMO, argumentName: 'vesselIMO' },
            { argument: props.arrivalTime, argumentName: 'arrivalTime' },
            { argument: props.userId, argumentName: 'userId' }
        ];

        const guardResult = Guard.againstNullOrUndefinedBulk(guardedProps);
        if (!guardResult.succeeded) {
            return Result.fail<VesselVisitExecution>(guardResult.message);
        }

        if (isNaN(props.arrivalTime.getTime())) {
            return Result.fail<VesselVisitExecution>('arrivalTime must be a valid Date');
        }

        const status = props.status || 'InProgress';

        const vesselVisitExecution = new VesselVisitExecution(
            {
                vvnId: props.vvnId,
                vesselIMO: props.vesselIMO,
                arrivalTime: props.arrivalTime,
                userId: props.userId,
                status: status,
                dockId: props.dockId,
                log: props.log,
                operations: props.operations
            },
            id
        );

        return Result.ok<VesselVisitExecution>(vesselVisitExecution);
    }

    /**
     * Updates the status of this VVE.
     * Note: statuses are stored as free-text strings in this project.
     */
    public updateStatus(newStatus: string): Result<void> {
        if (!newStatus || newStatus.trim().length === 0) {
            return Result.fail<void>('Status is required');
        }

        this.props.status = newStatus.trim();
        return Result.ok<void>();
    }
}
