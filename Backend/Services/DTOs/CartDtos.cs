using System.ComponentModel.DataAnnotations;

namespace Backend.Services.DTOs;

/// <summary>Body of <c>POST /api/cart/items</c>. The quantity is added to what is already in the cart.</summary>
public class AddCartItemRequest
{
    [Range(1, int.MaxValue)]
    public int ProductId { get; set; }

    [Range(1, int.MaxValue)]
    public int Quantity { get; set; } = 1;
}

/// <summary>Body of <c>PUT /api/cart/items/{productId}</c>: the new absolute quantity.</summary>
public class UpdateCartItemRequest
{
    [Range(1, int.MaxValue)]
    public int Quantity { get; set; }
}

public record CartItemDto(
    int ProductId,
    string ProductName,
    decimal UnitPrice,
    int Quantity,
    int StockQuantity,
    decimal LineTotal);

/// <summary>The user's cart. Totals are always calculated by the server from current prices.</summary>
public record CartDto(IReadOnlyList<CartItemDto> Items, int TotalQuantity, decimal TotalPrice);
