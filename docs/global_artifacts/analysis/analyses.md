# Analyses

## Domain Model

### Overview

![Overview](./images/0_domain_model.svg)

### Overview with DDD

![Overview With DDD](./images/1_domain_model_ddd.svg)

### Logistic Operator

![Logistic Operator](./images/1.1_logistic_operator.svg)

### Staff

![Staff](./images/1.2_staff.svg)

### Physical Resource

![Physical Resource](./images/1.3_physical_resource.svg)

### Dock

![Dock](./images/1.4_dock.svg)

### Storage Area

![Storage Area](./images/1.5_storage_area.svg)

### Shipping Agent

![Shipping Agent](./images/1.6_shipping_agent.svg)

### Task

![Task](./images/1.7_task.svg)

### Vessel

![Vessel](./images/1.8_vessel.svg)

### Vessel Visit Notification

![Vessel Visit Notification](./images/1.9_vessel_visit_notification.svg)

### Cargo Manifest

![Cargo Manifest](./images/1.10_cargo_manifest.svg)



## Questions to Clarify Requirements

> **Question:**
>
> In US 2.2.4, the first Acceptance Criterion assigns both the yard and the warehouse to a type that we call “Storage area.” However, in the System description, the statements separate the yard and the warehouse: the yard is only a place to temporarily keep containers, while the warehouse can be used both for storage and for customs inspections or unpacking. Therefore, they serve different functions. For the current US, they seem to serve the same purpose, but for an business idea or a future US, they have different functions.
> 
> My question is: should we group the yard and the warehouse under one type, such as “Storage area,” or should we separate them to allow for different functions in the future? 
> 
> Phrases that i think that are important for this:
> * Be moved to a warehouse inside the port for customs inspection, consolidation, or unpacking.
> * The main components include docks (or quays) where vessels berth for loading and unloading operations, container yards for temporary storage of containers, and warehouses for cargo requiring additional handling or inspection
> * Each storage area must have a unique identifier, type (e.g., yard, warehouse), and location within the port.
> 
> * The Port Authority is responsible for managing these facilities, ensuring that docks are allocated appropriately, yard capacity is monitored, and warehouses are operated according to port regulations and safety standards.
>
> **Answer:**
>
> Your question is well-founded and pertinent. But, from a purely business perspective, it also contains the answer.
> 
> Indeed, we often refer to yards and warehouses as "storage areas" whenever their function is not in question.
> 
> This is the case of the US 2.2.4.
> 
> However, when business needs require/restrict storage areas based on their function, this distinction is made explicitly.
> 
> Therefore, it is important that the system be able to distinguish (somehow) between them.
> 
> The way it makes this distinction seems to me to be more technical... especially since, according to the US, the user indicates the type of storage area (s)he intends to create/update.

<br>

> **Question:** 
> 
> When a vessel visit notification is submitted, we understand that it includes documentation like cargo manifests and crew manifests that declare what's on board the vessel. However, we want to confirm: Are there specific operational activities that need to be planned, assigned, and tracked separately from these manifests?
> 
> We know that there is a need to assign specific loading/unloading operations to staff and equipment, but it is mentioned in the document that transportation is also a task but is it included on the manifest?
> 
> We also know there are tasks related to the maintenance of a vessel and of the dock itself. So, it should be necessary to have an assignment and not just the manifest as there are activities outside of just the manifests.
> 
> So should we consider tasks that can or not be related to manifests or should we just consider the manifests themselves?
>
> **Answer:**