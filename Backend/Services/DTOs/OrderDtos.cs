using System.ComponentModel.DataAnnotations;

namespace Backend.Services.DTOs;

/// <summary>Body of PUT /api/admin/orders/{id}/status, e.g. "Shipped".</summary>
public class UpdateOrderStatusRequest
{
	[Required, MaxLength(20)]
	public string Status { get; set; } = string.Empty;
}

/// <summary>One order line. UnitPrice is the price at the moment of ordering.</summary>
public record OrderItemDto(
	int ProductId,
	string ProductName,
	int Quantity,
	decimal UnitPrice,
	decimal LineTotal);

public record OrderDto(
	int Id,
	DateTime CreatedAt,
	string Status,
	decimal TotalPrice,
	int UserId,
	string UserEmail,
	IReadOnlyList<OrderItemDto> Items);